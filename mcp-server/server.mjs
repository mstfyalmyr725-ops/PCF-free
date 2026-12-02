import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';

const SUPABASE_URL = (process.env.PCF_SUPABASE_URL || 'https://wlsvbziqtcztchbicazp.supabase.co').replace(/\/$/, '');
const SUPABASE_ANON_KEY = process.env.PCF_SUPABASE_ANON_KEY || '';
const ACCESS_TOKEN = process.env.PCF_ACCESS_TOKEN || '';

const server = new Server({ name: 'pcf-mcp-server', version: '1.0.0' }, { capabilities: { tools: {} } });

async function sb(path, options = {}, needsUser = true) {
  if (!SUPABASE_ANON_KEY) throw new Error('Set PCF_SUPABASE_ANON_KEY in the MCP environment.');
  if (needsUser && !ACCESS_TOKEN) throw new Error('Set PCF_ACCESS_TOKEN to a Supabase access token for your own PCF account.');
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    'Content-Type': 'application/json',
    ...(needsUser ? { Authorization: `Bearer ${ACCESS_TOKEN}` } : {}),
    ...(options.headers || {})
  };
  const response = await fetch(`${SUPABASE_URL}${path}`, { ...options, headers });
  const body = await response.text();
  let data;
  try { data = body ? JSON.parse(body) : null; } catch { data = body; }
  if (!response.ok) throw new Error(typeof data === 'object' ? (data?.message || data?.error || `Supabase HTTP ${response.status}`) : `Supabase HTTP ${response.status}: ${body.slice(0, 300)}`);
  return data;
}

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    { name: 'pcf_status', description: 'Check that the PCF Supabase API is reachable.', inputSchema: { type: 'object', properties: {} } },
    { name: 'pcf_get_my_credits', description: 'Read the signed-in PCF account credit balance.', inputSchema: { type: 'object', properties: {} } },
    { name: 'pcf_list_my_generations', description: 'List recent image generations belonging to the signed-in PCF account.', inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 30, default: 10 } } } },
    { name: 'pcf_generate_image', description: 'Generate an image using the existing PCF Edge Function; credits are charged by the server-side function.', inputSchema: { type: 'object', properties: { prompt: { type: 'string', minLength: 1, maxLength: 500 }, model: { type: 'string', enum: ['flux','turbo','gptimage','zimage','sana'] }, size: { type: 'string', enum: ['1024x1024','1024x1536','1536x1024'] } }, required: ['prompt'] } }
  ]
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;
  try {
    if (name === 'pcf_status') {
      const response = await fetch(`${SUPABASE_URL}/auth/v1/health`);
      return { content: [{ type: 'text', text: JSON.stringify({ reachable: response.ok, status: response.status, service: 'PCF Supabase Auth' }) }] };
    }
    if (name === 'pcf_get_my_credits') {
      const balance = await sb('/rest/v1/rpc/get_balance', { method: 'POST', body: '{}' });
      return { content: [{ type: 'text', text: JSON.stringify({ balance }) }] };
    }
    if (name === 'pcf_list_my_generations') {
      const limit = z.number().int().min(1).max(30).catch(10).parse(args.limit ?? 10);
      const rows = await sb(`/rest/v1/generations?select=*&order=created_at.desc&limit=${limit}`);
      return { content: [{ type: 'text', text: JSON.stringify(rows) }] };
    }
    if (name === 'pcf_generate_image') {
      const parsed = z.object({ prompt: z.string().trim().min(1).max(500), model: z.enum(['flux','turbo','gptimage','zimage','sana']).default('flux'), size: z.enum(['1024x1024','1024x1536','1536x1024']).default('1024x1024') }).parse(args);
      const result = await sb('/functions/v1/generate', { method: 'POST', body: JSON.stringify(parsed) });
      const content = [{ type: 'text', text: JSON.stringify({ success: true, balance: result?.balance ?? null }) }];
      if (typeof result?.image === 'string' && result.image.startsWith('data:image/')) {
        const match = result.image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
        if (match) content.push({ type: 'image', mimeType: match[1], data: match[2] });
      }
      return { content };
    }
    throw new Error(`Unknown tool: ${name}`);
  } catch (error) {
    return { isError: true, content: [{ type: 'text', text: error.message || 'PCF MCP request failed' }] };
  }
});

await server.connect(new StdioServerTransport());
