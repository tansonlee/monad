import { createMcpHandler } from "mcp-handler";
import { sections } from "@/lib/sections";

// No auth yet: add it before exposing personal data or deploying.
const handler = createMcpHandler((server) => {
  server.registerTool(
    "list_sections",
    { description: "List the sections of the Monad app." },
    async () => ({ content: [{ type: "text", text: JSON.stringify(sections) }] }),
  );
});

export { handler as GET, handler as POST };
