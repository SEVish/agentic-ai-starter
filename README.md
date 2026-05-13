# Agentic AI Starter

A small full-stack app that turns a rough product idea into an AI app blueprint.

It includes:

- A Node/Express server
- An OpenAI-powered agent loop using the Responses API
- Local tools the agent can call during reasoning
- A responsive frontend for entering a goal and inspecting tool traces

## Quick start

1. Install dependencies:

```bash
npm install
```

2. Create a local env file:

```bash
copy .env.example .env
```

3. Add your OpenAI API key to `.env`.

4. Start the app:

```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000)

## Environment variables

- `OPENAI_API_KEY`: required
- `OPENAI_MODEL`: optional, defaults to `gpt-5`
- `PORT`: optional, defaults to `3000`

## How it works

The backend sends the user's goal to OpenAI using the Responses API. If the model emits function calls, the server executes the matching local tools and returns the tool outputs to the model until it produces a final answer.

Included tools:

- `get_current_time`
- `search_playbooks`
- `estimate_delivery`

## Why this counts as agentic

This is not just a single prompt-response flow. The model can:

- Decide when a tool is needed
- Call multiple tools in sequence
- Inspect returned results
- Revise its plan before producing the final output

## Notes

- The workspace started empty, so this app was scaffolded from scratch.
- The tool catalog is intentionally small and local so the project stays easy to understand and extend.
- The current implementation uses the official OpenAI JavaScript SDK and the Responses API / function calling flow described in OpenAI docs:
  - [Developer quickstart](https://platform.openai.com/docs/quickstart/overview/getting-started)
  - [Function calling guide](https://platform.openai.com/docs/guides/function-calling)
  - [Using tools with the Responses API](https://platform.openai.com/docs/guides/tools?api-mode=responses)
