import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { createTodo, deleteTodo, listTodos, updateTodo } from "@/lib/todos";

const id = z.int32().positive();
const title = z.string().trim().min(1);

// Thrown errors reach the client as MCP error results.
function result(data: object | undefined) {
  if (!data) throw new Error("No todo with that id");
  return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
}

export function registerTodoTools(server: McpServer) {
  server.registerTool(
    "list_todos",
    {
      description: "List todos, open ones first. Pass done to get only completed (true) or open (false) ones.",
      inputSchema: z.object({ done: z.boolean().optional() }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ done }) => result(await listTodos(done)),
  );

  server.registerTool(
    "add_todo",
    {
      description: "Add an open todo.",
      inputSchema: z.object({ title }),
      annotations: { destructiveHint: false, openWorldHint: false },
    },
    async ({ title }) => result(await createTodo(title)),
  );

  server.registerTool(
    "update_todo",
    {
      description: "Rename a todo and/or mark it done or open. Omitted fields keep their value.",
      inputSchema: z
        .object({ id, title: title.optional(), done: z.boolean().optional() })
        .refine((todo) => todo.title !== undefined || todo.done !== undefined, "Pass title and/or done"),
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ id, ...values }) => result(await updateTodo(id, values)),
  );

  server.registerTool(
    "delete_todo",
    {
      description: "Permanently delete a todo.",
      inputSchema: z.object({ id }),
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ id }) => result(await deleteTodo(id)),
  );
}
