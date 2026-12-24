import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import * as db from "@/lib/todos";

const id = z.int32().positive();
const hasChange = (values: object) => Object.entries(values).some(([key, value]) => key !== "id" && value !== undefined);
const needsChange = "Pass at least one field to change";

const adds = { destructiveHint: false, openWorldHint: false };
const changes = { destructiveHint: true, idempotentHint: true, openWorldHint: false };

// Thrown errors reach the client as MCP error results.
function result(data: object | undefined) {
  if (!data) throw new Error("Nothing with that id");
  return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
}

export function registerTodoTools(server: McpServer) {
  server.registerTool(
    "list_todos",
    {
      description: "List todos with their subtasks. Pass done to get only completed (true) or open (false) ones.",
      inputSchema: z.object({ done: z.boolean().optional() }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ done }) => result(await db.listTodos(done)),
  );

  server.registerTool(
    "add_todo",
    { description: "Add an open todo.", inputSchema: db.newTodo, annotations: adds },
    async (values) => result(await db.createTodo(values)),
  );

  server.registerTool(
    "update_todo",
    {
      description: "Edit a todo, or mark it done or open. Omitted fields keep their value.",
      inputSchema: db.todoPatch.extend({ id }).refine(hasChange, needsChange),
      annotations: changes,
    },
    async ({ id, ...values }) => result(await db.updateTodo(id, values)),
  );

  server.registerTool(
    "delete_todo",
    {
      description: "Permanently delete a todo and its subtasks.",
      inputSchema: z.object({ id }),
      annotations: changes,
    },
    async ({ id }) => result(await db.deleteTodo(id)),
  );

  server.registerTool(
    "add_subtask",
    { description: "Add a subtask to a todo.", inputSchema: db.newSubtask, annotations: adds },
    async (values) => result(await db.createSubtask(values)),
  );

  server.registerTool(
    "update_subtask",
    {
      description: "Rename a subtask, or mark it done or open. id is the subtask's own id.",
      inputSchema: db.subtaskPatch.extend({ id }).refine(hasChange, needsChange),
      annotations: changes,
    },
    async ({ id, ...values }) => result(await db.updateSubtask(id, values)),
  );

  server.registerTool(
    "delete_subtask",
    {
      description: "Permanently delete a subtask. id is the subtask's own id.",
      inputSchema: z.object({ id }),
      annotations: changes,
    },
    async ({ id }) => result(await db.deleteSubtask(id)),
  );
}
