import "dotenv/config";
import express from "express";
import cors from "cors";
import OpenAI from "openai";

const app = express();
const port = Number(process.env.PORT || 3000);

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

const playbooks = [
  {
    id: "customer-support-agent",
    name: "Customer support agent",
    tags: ["support", "helpdesk", "operations", "automation"],
    summary:
      "Best for handling repetitive customer issues, summarizing tickets, and drafting replies with escalation logic.",
    architecture: [
      "Conversation router for ticket intake",
      "Knowledge retrieval over help docs and prior tickets",
      "Escalation workflow for refund, billing, and outage cases"
    ]
  },
  {
    id: "sales-research-agent",
    name: "Sales research agent",
    tags: ["sales", "lead-gen", "prospecting", "research"],
    summary:
      "Best for researching target accounts, drafting outreach angles, and preparing discovery briefs for sales teams.",
    architecture: [
      "Lead qualification and enrichment step",
      "Account research against internal CRM and public data",
      "Brief generation with talk tracks and next actions"
    ]
  },
  {
    id: "productivity-copilot",
    name: "Team productivity copilot",
    tags: ["internal", "productivity", "knowledge", "operations"],
    summary:
      "Best for summarizing internal docs, answering process questions, and turning goals into execution plans.",
    architecture: [
      "Workspace-aware retrieval layer",
      "Task planning with milestones and owners",
      "Action logging and human approval points"
    ]
  },
  {
    id: "content-studio-agent",
    name: "Content studio agent",
    tags: ["marketing", "content", "social", "seo"],
    summary:
      "Best for content ideation, campaign planning, and converting one source asset into multiple channel-ready drafts.",
    architecture: [
      "Brief ingestion and audience analysis",
      "Multi-format draft generation",
      "Brand review and approval workflow"
    ]
  }
];

const tools = [
  {
    type: "function",
    name: "get_current_time",
    description: "Get the current date and time in Asia/Kolkata.",
    parameters: {
      type: "object",
      properties: {},
      additionalProperties: false
    },
    strict: true
  },
  {
    type: "function",
    name: "search_playbooks",
    description:
      "Search starter AI agent playbooks by business goal, use case, or tag to ground recommendations.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "What kind of app or workflow the user wants to build."
        }
      },
      required: ["query"],
      additionalProperties: false
    },
    strict: true
  },
  {
    type: "function",
    name: "estimate_delivery",
    description:
      "Estimate delivery complexity, team shape, and timeline for an AI app idea.",
    parameters: {
      type: "object",
      properties: {
        scope: {
          type: "string",
          enum: ["small", "medium", "large"]
        },
        ux: {
          type: "string",
          enum: ["simple", "moderate", "rich"]
        },
        integrations: {
          type: "integer",
          minimum: 0,
          maximum: 20
        }
      },
      required: ["scope", "ux", "integrations"],
      additionalProperties: false
    },
    strict: true
  }
];

function getCurrentTime() {
  return {
    timezone: "Asia/Kolkata",
    iso: new Date().toISOString(),
    local: new Intl.DateTimeFormat("en-IN", {
      dateStyle: "full",
      timeStyle: "long",
      timeZone: "Asia/Kolkata"
    }).format(new Date())
  };
}

function searchPlaybooks(query) {
  const normalized = query.toLowerCase();
  const matches = playbooks.filter((playbook) => {
    const corpus = [
      playbook.name,
      playbook.summary,
      ...playbook.tags,
      ...playbook.architecture
    ]
      .join(" ")
      .toLowerCase();

    return normalized
      .split(/\s+/)
      .filter(Boolean)
      .some((token) => corpus.includes(token));
  });

  return {
    query,
    matches: matches.length ? matches : playbooks.slice(0, 2)
  };
}

function estimateDelivery({ scope, ux, integrations }) {
  const scopeScore = { small: 1, medium: 2, large: 4 }[scope];
  const uxScore = { simple: 0, moderate: 1, rich: 2 }[ux];
  const integrationScore = Math.min(4, Math.ceil(integrations / 2));
  const total = scopeScore + uxScore + integrationScore;

  let weeks = "1-2 weeks";
  let team = "1 engineer";
  let risk = "low";

  if (total >= 4) {
    weeks = "3-5 weeks";
    team = "1 engineer + 1 product-minded designer";
    risk = "medium";
  }

  if (total >= 7) {
    weeks = "6-10 weeks";
    team = "2 engineers + 1 designer + stakeholder review";
    risk = "high";
  }

  return {
    scope,
    ux,
    integrations,
    suggested_timeline: weeks,
    suggested_team: team,
    delivery_risk: risk
  };
}

async function runTool(name, rawArguments) {
  const args = rawArguments ? JSON.parse(rawArguments) : {};

  switch (name) {
    case "get_current_time":
      return getCurrentTime();
    case "search_playbooks":
      return searchPlaybooks(args.query);
    case "estimate_delivery":
      return estimateDelivery(args);
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

async function runAgent(goal) {
  if (!openai) {
    throw new Error("Missing OPENAI_API_KEY. Add it to your .env file.");
  }

  const systemPrompt = `
You are Builder, an agentic AI product architect.
Your job is to turn a user's app idea into a crisp build plan.

Always:
- Ask tool-backed questions internally before deciding.
- Use search_playbooks when the user's use case is ambiguous or business-oriented.
- Use estimate_delivery when recommending implementation scope.
- Use get_current_time only if time or urgency matters.
- Return a final answer with these sections in markdown:
  1. Product Direction
  2. Agent Workflow
  3. Suggested Stack
  4. First Build Milestone
Keep the answer practical and founder-friendly.
`.trim();

  let response = await openai.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-5",
    instructions: systemPrompt,
    input: goal,
    tools
  });

  const toolSteps = [];
  let safetyCounter = 0;

  while (safetyCounter < 8) {
    const functionCalls = (response.output || []).filter(
      (item) => item.type === "function_call"
    );

    if (!functionCalls.length) {
      return {
        answer: response.output_text,
        toolSteps
      };
    }

    const toolOutputs = [];

    for (const call of functionCalls) {
      const result = await runTool(call.name, call.arguments);

      toolSteps.push({
        tool: call.name,
        arguments: call.arguments ? JSON.parse(call.arguments) : {},
        result
      });

      toolOutputs.push({
        type: "function_call_output",
        call_id: call.call_id,
        output: JSON.stringify(result)
      });
    }

    response = await openai.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-5",
      previous_response_id: response.id,
      input: toolOutputs,
      tools
    });

    safetyCounter += 1;
  }

  throw new Error("The agent exceeded the tool loop limit.");
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    hasApiKey: Boolean(process.env.OPENAI_API_KEY),
    model: process.env.OPENAI_MODEL || "gpt-5"
  });
});

app.post("/api/agent", async (req, res) => {
  try {
    const goal = String(req.body?.goal || "").trim();

    if (!goal) {
      return res.status(400).json({ error: "Please provide a goal." });
    }

    const result = await runAgent(goal);
    return res.json(result);
  } catch (error) {
    return res.status(500).json({
      error: error instanceof Error ? error.message : "Unknown server error."
    });
  }
});

app.listen(port, () => {
  console.log(`Agentic AI app running at http://localhost:${port}`);
});
