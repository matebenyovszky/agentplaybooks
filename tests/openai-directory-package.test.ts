import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { collectDirectoryFiles, directoryMcp } from '../scripts/pack-openai-directory.mjs';
import { buildZipStore, listZipStore } from '../packages/cli/scripts/pack-openai-skills-zip.mjs';
import { managementTools } from '../src/app/api/_shared/management-tools';
import { managementToolset } from '../src/app/api/_shared/management-toolsets';

describe('hosted OpenAI directory package', () => {
  it('round-trips OAuth MCP and a self-contained hosted skill together', async () => {
    const files = await collectDirectoryFiles();
    const unpacked = listZipStore(buildZipStore([...files].map(([name, data]) => ({ name, data }))));
    expect(unpacked.map((file: { name: string }) => file.name)).toContain('mcp.json');
    const mcp = JSON.parse(files.get('mcp.json')!.toString());
    expect(mcp.mcpServers['agentplaybooks-account'].url).toBe('https://agentplaybooks.ai/api/mcp/manage?toolset=directory');
    expect(mcp.mcpServers['agentplaybooks-account'].headers).toBeUndefined();
    expect(mcp.mcpServers['agentplaybooks-account'].extensions['com.openai'].auth).toEqual({
      type: 'oauth', client: { mode: 'dcr' },
      authorizationUrl: 'https://zcphxfospbvqplonkvco.supabase.co/auth/v1/oauth/authorize',
      tokenUrl: 'https://zcphxfospbvqplonkvco.supabase.co/auth/v1/oauth/token',
      registrationUrl: 'https://zcphxfospbvqplonkvco.supabase.co/auth/v1/oauth/clients/register',
      defaultScopes: ['openid', 'email', 'profile', 'offline_access'],
    });
    const plugin = JSON.parse(files.get('plugin.json')!.toString());
    expect(plugin.name).toBe('agentplaybooks-hosted');
    const presentation = plugin.extensions['com.openai'].interface;
    expect(presentation.displayName).toBe('AgentPlaybooks');
    expect(presentation.shortDescription.length).toBeLessThanOrEqual(30);
    for (const [field, size] of Object.entries({ logo: 512, logoDark: 512, composerIcon: 128, composerIconDark: 128 })) {
      const asset = files.get(presentation[field].slice(2));
      expect(asset, field).toBeDefined();
      expect(await sharp(asset).metadata()).toMatchObject({ format: 'png', width: size, height: size });
    }
    expect(plugin.extensions['com.openai'].review.test_cases.positive).toHaveLength(5);
    expect(plugin.extensions['com.openai'].review.test_cases.negative).toHaveLength(3);
    const directory = managementToolset(managementTools(), 'directory');
    if ('error' in directory) throw new Error(directory.error);
    const exposedNames = new Set(directory.advertised.map(tool => tool.name));
    expect(directory.advertised.every(tool => tool.title && !tool.title.includes('_'))).toBe(true);
    for (const scenario of plugin.extensions['com.openai'].review.test_cases.positive) {
      for (const name of scenario.tools_triggered.split(',').map((value: string) => value.trim())) {
        expect(exposedNames.has(name), `Review scenario refers to unavailable tool ${name}`).toBe(true);
      }
    }
    expect(files.has(plugin.extensions['com.openai'].onboardingSkill.replace(/^\.\//, ''))).toBe(true);
    const skill = files.get('skills/playbooks/SKILL.md')!.toString();
    expect(skill).toContain('get_memory_context');
    expect(skill).not.toMatch(/find_tools|call_connected_tool|use_secret|list_secrets/);
    expect(skill).not.toMatch(/CLAUDE_PLUGIN_ROOT|node packages|\/mcp|agentplaybooks-servers/);
  });

  it('refuses credential-bearing headers and unexpected destinations', () => {
    const server = { type: 'streamable-http', url: 'https://agentplaybooks.ai/api/mcp/manage' };
    expect(() => directoryMcp({ mcpServers: { 'agentplaybooks-account': { ...server, headers: { Authorization: 'secret' } } } })).toThrow('without credentials');
    expect(() => directoryMcp({ mcpServers: { 'agentplaybooks-account': { ...server, extensions: { 'com.openai': { auth: { type: 'api_key', value: 'secret' } } } } } })).toThrow('without credentials');
    expect(() => directoryMcp({ mcpServers: { 'agentplaybooks-account': { ...server, url: 'https://other.example/mcp' } } })).toThrow('public account endpoint');
  });

  it('imports an explicitly supplied public review recording without credentials', async () => {
    const files = await collectDirectoryFiles({ recordingUrl: 'https://example.com/review.mp4' });
    expect(JSON.parse(files.get('plugin.json')!.toString()).extensions['com.openai'].review.demo_recording_url).toBe('https://example.com/review.mp4');
    await expect(collectDirectoryFiles({ recordingUrl: 'http://example.com/review.mp4' })).rejects.toThrow('public HTTPS');
    await expect(collectDirectoryFiles({ recordingUrl: 'https://user:password@example.com/review.mp4' })).rejects.toThrow('without credentials');
  });
});
