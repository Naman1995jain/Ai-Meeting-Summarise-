from openai import OpenAI

# Initialize NVIDIA-hosted OpenAI-compatible client
client = OpenAI(
    base_url="https://integrate.api.nvidia.com/v1",
    api_key="nvapi-TT2DEmo61e6qZHfNJ3kxrO_K10Al2hzyoae5ADEqMUg9yjWvllESJqiW0GvV4F4U"
)

# Define the completion call
completion = client.chat.completions.create(
    model="meta/llama-3.1-70b-instruct",
    messages=[
        {
                        "role": "system",
                        "content": (
                            "You are an assistant that extracts structured information from user logs.\n"
                            "Return a clean JSON response with the following fields only:\n\n"
                            "{\n"
                            "  \"text\": original input,\n"

                            "    \"assignee\": string or null,\n"
                            "    \"task\": comma-separated string or null,\n"
                            "    \"project\": string or null,\n"
                            "    \"time\": string (e.g., '30 minutes') or null,\n"
                            "    \"title\": short title,\n"
                            "    \"summary\": 3-5 line summary,\n"
                            "    \"status\": 'to-do', 'in-progress', 'completed', or 'blocked',\n"
                            "    \"action_items\": string or 'None'\n"
                            "  }\n"
                            "}\n\n"
                            "Respond with valid JSON as mentioned above only — no markdown and explanation."
                        )
                    },
        {
            "role": "user",
            "content": (
                "Worked on fixing the login issue assigned by John. Estimated around 2 hours. It's part of the authentication project. Need to check API token refresh bugs as well."
                
            )
        }
    ],
    temperature=0.5,
    top_p=0.7,
    max_tokens=1024,
    stream=True
)

# Stream and print output
for chunk in completion:
    if chunk.choices[0].delta.content is not None:
        print(chunk.choices[0].delta.content, end="")
