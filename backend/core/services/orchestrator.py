import time
from concurrent.futures import ThreadPoolExecutor

from asgiref.sync import async_to_sync
from django.db import close_old_connections

from core.models import AIAgent, WorkflowExecution
from core.services.llm import OllamaProvider


class OrchestrationError(Exception):
    pass


class WorkflowOrchestrator:

    MAX_NODES = 50
    MAX_WORKERS = 4
    MAX_INPUT_LENGTH = 20000

    def __init__(self, execution):
        self.execution = execution
        self.workflow = execution.workflow

        self.nodes = self.workflow.nodes
        self.edges = self.workflow.edges

        self.results = {}
        self.logs = []

    def validate_graph(self):
        if not isinstance(self.nodes, list):
            raise OrchestrationError("Invalid nodes configuration.")

        if not isinstance(self.edges, list):
            raise OrchestrationError("Invalid edges configuration.")

        if not self.nodes or len(self.nodes) > self.MAX_NODES:
            raise OrchestrationError(
                f"Workflow must contain 1-{self.MAX_NODES} nodes."
            )

        ids = [node.get("id") for node in self.nodes]

        if any(not isinstance(i, str) or not i for i in ids):
            raise OrchestrationError("Every node needs a valid ID.")

        if len(ids) != len(set(ids)):
            raise OrchestrationError("Duplicate node IDs detected.")

        node_map = {node["id"]: node for node in self.nodes}

        adjacency = {node_id: [] for node_id in ids}
        indegree = {node_id: 0 for node_id in ids}

        for edge in self.edges:
            source = edge.get("source")
            target = edge.get("target")

            if source not in node_map or target not in node_map:
                raise OrchestrationError(
                    "An edge references a missing node."
                )

            if source == target:
                raise OrchestrationError(
                    "Self-referencing nodes are not allowed."
                )

            adjacency[source].append(target)
            indegree[target] += 1

        # Topological sorting
        queue = [
            node_id
            for node_id, degree in indegree.items()
            if degree == 0
        ]

        visited = []

        while queue:
            current = queue.pop(0)
            visited.append(current)

            for target in adjacency[current]:
                indegree[target] -= 1

                if indegree[target] == 0:
                    queue.append(target)

        if len(visited) != len(ids):
            raise OrchestrationError(
                "Workflow contains a cycle."
            )

        if not any(
            node.get("type") == "input"
            for node in self.nodes
        ):
            raise OrchestrationError(
                "Workflow requires an input node."
            )

        if not any(
            node.get("type") == "output"
            for node in self.nodes
        ):
            raise OrchestrationError(
                "Workflow requires an output node."
            )

        return node_map, adjacency

    def execute_agent(self, node, upstream_results):
        close_old_connections()

        try:
            agent_id = node.get("data", {}).get("agent_id")

            if not agent_id:
                raise OrchestrationError(
                    "Agent node has no configured AI Agent."
                )

            agent = AIAgent.objects.get(
                id=agent_id,
                organization=self.workflow.organization,
                status=AIAgent.Status.ACTIVE,
            )

            if agent.provider != AIAgent.Provider.OLLAMA:
                raise OrchestrationError(
                    "Unsupported AI provider."
                )

            context = "\n\n".join(
                str(result)
                for result in upstream_results
                if result
            )

            if len(context) > self.MAX_INPUT_LENGTH:
                raise OrchestrationError(
                    "Agent context exceeds the input limit."
                )

            provider = OllamaProvider()

            result = async_to_sync(provider.generate)(
                model=agent.model_name,
                system_prompt=agent.system_prompt,
                user_message=context,
                temperature=agent.temperature,
                max_tokens=agent.max_tokens,
            )

            return result["content"]

        finally:
            close_old_connections()

    def run(self):
        started = time.monotonic()

        node_map, adjacency = self.validate_graph()

        incoming = {node_id: [] for node_id in node_map}

        for edge in self.edges:
            incoming[edge["target"]].append(edge["source"])

        remaining = set(node_map.keys())
        completed = set()

        self.execution.status = WorkflowExecution.Status.RUNNING
        self.execution.save(update_fields=["status", "updated_at"])

        while remaining:
            ready = [
                node_id
                for node_id in remaining
                if all(
                    parent in completed
                    for parent in incoming[node_id]
                )
            ]

            if not ready:
                raise OrchestrationError(
                    "Unable to resolve workflow dependencies."
                )

            # Independent nodes execute in parallel.
            with ThreadPoolExecutor(
                max_workers=self.MAX_WORKERS
            ) as executor:

                futures = {}

                for node_id in ready:
                    node = node_map[node_id]
                    node_type = node.get("type")

                    upstream = [
                        self.results[parent]
                        for parent in incoming[node_id]
                    ]

                    if node_type == "input":
                        futures[node_id] = (
                            None,
                            self.execution.input_text
                        )

                    elif node_type == "agent":
                        futures[node_id] = (
                            executor.submit(
                                self.execute_agent,
                                node,
                                upstream,
                            ),
                            None
                        )

                    elif node_type == "output":
                        futures[node_id] = (
                            None,
                            "\n\n".join(
                                str(value)
                                for value in upstream
                            )
                        )

                    else:
                        raise OrchestrationError(
                            f"Unsupported node type: {node_type}"
                        )

                for node_id in ready:
                    future, immediate = futures[node_id]

                    if future is not None:

                        self.results[node_id] = future.result()

                    else:

                        self.results[node_id] = immediate

                    node = node_map[node_id]

                    self.logs.append({

                        "node_id": node_id,

                        "node_name": node.get("data", {}).get(

                            "label", node_id

                        ),

                        "status": "completed",

                    })

                    remaining.remove(node_id)

                    completed.add(node_id)

                    self.execution.node_results = self.results.copy()

                    self.execution.execution_logs = self.logs.copy()

                    self.execution.save(update_fields=[

                        "node_results",

                        "execution_logs",

                        "updated_at",

                    ])

        output_nodes = [

            node["id"]

            for node in self.nodes

            if node.get("type") == "output"

        ]

        self.execution.output_text = "\n\n".join(

            self.results[node_id]

            for node_id in output_nodes

        )

        self.execution.status = WorkflowExecution.Status.COMPLETED

        self.execution.duration_ms = int(

            (time.monotonic() - started) * 1000

        )

        self.execution.save()

        return self.execution