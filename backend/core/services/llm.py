import httpx
from django.conf import settings


class AIProviderError(Exception):
    pass


class OllamaProvider:

    def __init__(self):
        self.base_url = getattr(
            settings,
            "OLLAMA_BASE_URL",
            "http://127.0.0.1:11434"
        )

        self.timeout = getattr(
            settings,
            "OLLAMA_TIMEOUT",
            180
        )

    async def generate(
        self,
        model: str,
        system_prompt: str,
        user_message: str,
        temperature: float = 0.3,
        max_tokens: int = 2048,
    ) -> dict:

        payload = {
            "model": model,
            "stream": False,
            "messages": [
                {
                    "role": "system",
                    "content": system_prompt,
                },
                {
                    "role": "user",
                    "content": user_message,
                },
            ],
            "options": {
                "temperature": temperature,
                "num_predict": max_tokens,
            },
        }

        try:
            async with httpx.AsyncClient(
                timeout=self.timeout
            ) as client:

                response = await client.post(
                    f"{self.base_url}/api/chat",
                    json=payload,
                )

                response.raise_for_status()
                data = response.json()

                message = data.get("message", {})
                content = message.get("content", "")

                if not content:
                    raise AIProviderError(
                        "The AI provider returned an empty response."
                    )

                return {
                    "content": content,
                    "model": data.get("model", model),
                    "prompt_tokens": data.get(
                        "prompt_eval_count", 0
                    ),
                    "completion_tokens": data.get(
                        "eval_count", 0
                    ),
                    "total_duration": data.get(
                        "total_duration", 0
                    ),
                }

        except httpx.TimeoutException as exc:
            raise AIProviderError(
                "AI execution timed out. Check model performance."
            ) from exc

        except httpx.ConnectError as exc:
            raise AIProviderError(
                "Cannot connect to Ollama. "
                "Check whether the Ollama service is running."
            ) from exc

        except httpx.HTTPStatusError as exc:
            raise AIProviderError(
                f"Ollama returned HTTP {exc.response.status_code}."
            ) from exc

        except AIProviderError:
            raise

        except Exception as exc:
            raise AIProviderError(
                f"Unexpected AI provider error: {str(exc)}"
            ) from exc