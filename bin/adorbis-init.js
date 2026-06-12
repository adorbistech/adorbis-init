#!/usr/bin/env node

const fs   = require('fs');
const path = require('path');
const os   = require('os');
const https = require('https');
const readline = require('readline');

// ── Colors ───────────────────────────────────────────────────────────────────
const c = {
  cyan:   s => `\x1b[36m${s}\x1b[0m`,
  green:  s => `\x1b[32m${s}\x1b[0m`,
  yellow: s => `\x1b[33m${s}\x1b[0m`,
  red:    s => `\x1b[31m${s}\x1b[0m`,
  bold:   s => `\x1b[1m${s}\x1b[0m`,
  dim:    s => `\x1b[2m${s}\x1b[0m`,
  purple: s => `\x1b[35m${s}\x1b[0m`,
};

const BASE_URL = 'https://api.adorbistech.com';
const API_URL  = `${BASE_URL}/v1`;
const CONFIG_FILE = path.join(os.homedir(), '.adorbis', 'config.json');

// ── Banner ────────────────────────────────────────────────────────────────────
function banner() {
  console.log('');
  console.log(c.cyan(c.bold('  ╔═══════════════════════════════════════╗')));
  console.log(c.cyan(c.bold('  ║         ADORBIS AI — adorbis-init     ║')));
  console.log(c.cyan(c.bold('  ╚═══════════════════════════════════════╝')));
  console.log(c.dim('  One key. Every model. Auto-routed. v1.1.0'));
  console.log('');
}

// ── Help ──────────────────────────────────────────────────────────────────────
function showHelp() {
  banner();
  console.log(c.bold('  Usage:'));
  console.log(`    ${c.cyan('npx adorbis-init')}                 Interactive setup wizard`);
  console.log(`    ${c.cyan('npx adorbis-init --status')}        Show current configuration`);
  console.log(`    ${c.cyan('npx adorbis-init --add')} <tool>    Add a tool (e.g. --add cursor)`);
  console.log(`    ${c.cyan('npx adorbis-init --remove')} <tool> Remove a tool`);
  console.log(`    ${c.cyan('npx adorbis-init --update-key')}    Update API key across all tools`);
  console.log(`    ${c.cyan('npx adorbis-init --help')}          Show this help`);
  console.log('');
  console.log(c.bold('  Supported tools:'));
  console.log(`    ${c.dim('cline, cursor, continue, claude-code, aider, roo, opencode, zed')}`);
  console.log('');
  console.log(c.bold('  Departments:'));
  console.log(`    ${c.dim('adorbis/coder, adorbis/quick, adorbis/auto, adorbis/write, adorbis/reason')}`);
  console.log('');
}

// ── Readline helper ───────────────────────────────────────────────────────────
function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    rl.question(question, answer => { rl.close(); resolve(answer.trim()); });
  });
}

async function askSelect(question, options) {
  console.log(c.bold(question));
  options.forEach((opt, i) => {
    console.log(`  ${c.cyan((i+1).toString())}. ${opt.label} ${c.dim(opt.desc||'')}`);
  });
  console.log('');
  const answer = await ask(c.dim('  Enter number (or comma-separated for multiple): '));
  const nums = answer.split(',').map(n => parseInt(n.trim())-1).filter(n => n>=0 && n<options.length);
  return nums.map(n => options[n].value);
}

// ── API key validation ────────────────────────────────────────────────────────
function validateKey(key) {
  return new Promise(resolve => {
    const body = JSON.stringify({
      model: 'adorbis/quick',
      messages: [{ role: 'user', content: 'hi' }],
      max_tokens: 1,
    });
    const req = https.request({
      hostname: 'api.adorbistech.com',
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode === 200) resolve({ valid: true });
        else resolve({ valid: false, error: `Status ${res.statusCode}` });
      });
    });
    req.on('error', e => resolve({ valid: false, error: e.message }));
    req.setTimeout(12000, () => { req.destroy(); resolve({ valid: false, error: 'Timeout' }); });
    req.write(body);
    req.end();
  });
}

// ── Config persistence ────────────────────────────────────────────────────────
function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function readJSON(p) {
  if (!fs.existsSync(p)) return {};
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return {}; }
}

function writeJSON(p, d) {
  ensureDir(path.dirname(p));
  fs.writeFileSync(p, JSON.stringify(d, null, 2), 'utf8');
}

function loadAdorbisConfig() {
  return readJSON(CONFIG_FILE);
}

function saveAdorbisConfig(cfg) {
  writeJSON(CONFIG_FILE, cfg);
}

// ── Tool definitions ──────────────────────────────────────────────────────────
const TOOLS = {
  cline: {
    label: 'Cline', desc: '(VS Code AI agent)', protocol: 'openai',
    configPath: () => path.join(os.homedir(), '.vscode', 'settings.json'),
    write: (key, dept) => {
      const p = path.join(os.homedir(), '.vscode', 'settings.json');
      const s = readJSON(p);
      s['cline.apiProvider']   = 'openai-native';
      s['cline.openAiApiKey']  = key;
      s['cline.openAiBaseUrl'] = API_URL;
      s['cline.openAiModelId'] = dept;
      writeJSON(p, s);
      return p;
    },
    remove: () => {
      const p = path.join(os.homedir(), '.vscode', 'settings.json');
      const s = readJSON(p);
      delete s['cline.apiProvider'];
      delete s['cline.openAiApiKey'];
      delete s['cline.openAiBaseUrl'];
      delete s['cline.openAiModelId'];
      writeJSON(p, s);
    },
  },
  cursor: {
    label: 'Cursor', desc: '(AI code editor)', protocol: 'openai',
    configPath: () => path.join(os.homedir(), '.cursor', 'settings.json'),
    write: (key, dept) => {
      const p = path.join(os.homedir(), '.cursor', 'settings.json');
      const s = readJSON(p);
      s['openai.apiKey']  = key;
      s['openai.baseUrl'] = API_URL;
      writeJSON(p, s);
      return p;
    },
    remove: () => {
      const p = path.join(os.homedir(), '.cursor', 'settings.json');
      const s = readJSON(p);
      delete s['openai.apiKey'];
      delete s['openai.baseUrl'];
      writeJSON(p, s);
    },
  },
  continue: {
    label: 'Continue', desc: '(VS Code/JetBrains assistant)', protocol: 'openai',
    configPath: () => path.join(os.homedir(), '.continue', 'config.json'),
    write: (key, dept) => {
      const p = path.join(os.homedir(), '.continue', 'config.json');
      const cfg = readJSON(p);
      if (!cfg.models) cfg.models = [];
      const entry = { title: 'Adorbis AI', provider: 'openai', model: dept, apiKey: key, apiBase: API_URL };
      const idx = cfg.models.findIndex(m => m.title === 'Adorbis AI');
      if (idx >= 0) cfg.models[idx] = entry; else cfg.models.unshift(entry);
      writeJSON(p, cfg);
      return p;
    },
    remove: () => {
      const p = path.join(os.homedir(), '.continue', 'config.json');
      const cfg = readJSON(p);
      if (cfg.models) cfg.models = cfg.models.filter(m => m.title !== 'Adorbis AI');
      writeJSON(p, cfg);
    },
  },
  'claude-code': {
    label: 'Claude Code', desc: '(Anthropic agentic CLI)', protocol: 'anthropic',
    configPath: () => path.join(os.homedir(), '.claude', 'settings.json'),
    write: (key) => {
      const p = path.join(os.homedir(), '.claude', 'settings.json');
      const cfg = readJSON(p);
      cfg.ANTHROPIC_BASE_URL = BASE_URL;
      cfg.ANTHROPIC_API_KEY  = key;
      writeJSON(p, cfg);
      return p;
    },
    remove: () => {
      const p = path.join(os.homedir(), '.claude', 'settings.json');
      const cfg = readJSON(p);
      delete cfg.ANTHROPIC_BASE_URL;
      delete cfg.ANTHROPIC_API_KEY;
      writeJSON(p, cfg);
    },
  },
  aider: {
    label: 'Aider', desc: '(terminal pair programmer)', protocol: 'openai',
    configPath: () => path.join(os.homedir(), '.aider.conf.yml'),
    write: (key, dept) => {
      const p = path.join(os.homedir(), '.aider.conf.yml');
      fs.writeFileSync(p, `# Adorbis AI\nopenai-api-key: ${key}\nopenai-api-base: ${API_URL}\nmodel: ${dept}\n`, 'utf8');
      return p;
    },
    remove: () => {
      const p = path.join(os.homedir(), '.aider.conf.yml');
      if (fs.existsSync(p)) {
        let content = fs.readFileSync(p, 'utf8');
        content = content.replace(/# Adorbis AI\nopenai-api-key:.*\nopenai-api-base:.*\nmodel:.*\n/, '');
        fs.writeFileSync(p, content, 'utf8');
      }
    },
  },
  roo: {
    label: 'Roo Code', desc: '(Cline fork)', protocol: 'anthropic',
    configPath: () => path.join(os.homedir(), '.vscode', 'settings.json'),
    write: (key) => {
      const p = path.join(os.homedir(), '.vscode', 'settings.json');
      const s = readJSON(p);
      s['roo-cline.apiProvider']      = 'anthropic';
      s['roo-cline.anthropicApiKey']  = key;
      s['roo-cline.anthropicBaseUrl'] = BASE_URL;
      writeJSON(p, s);
      return p;
    },
    remove: () => {
      const p = path.join(os.homedir(), '.vscode', 'settings.json');
      const s = readJSON(p);
      delete s['roo-cline.apiProvider'];
      delete s['roo-cline.anthropicApiKey'];
      delete s['roo-cline.anthropicBaseUrl'];
      writeJSON(p, s);
    },
  },
  opencode: {
    label: 'OpenCode', desc: '(SST coding agent)', protocol: 'anthropic',
    configPath: () => path.join(os.homedir(), '.config', 'opencode', 'config.json'),
    write: (key) => {
      const p = path.join(os.homedir(), '.config', 'opencode', 'config.json');
      writeJSON(p, { provider: 'anthropic', model: 'claude-sonnet-4-6', anthropic: { apiKey: key, baseURL: `${BASE_URL}/v1` } });
      return p;
    },
    remove: () => {
      const p = path.join(os.homedir(), '.config', 'opencode', 'config.json');
      if (fs.existsSync(p)) fs.unlinkSync(p);
    },
  },
  zed: {
    label: 'Zed', desc: '(fast multiplayer editor)', protocol: 'openai',
    configPath: () => path.join(os.homedir(), '.config', 'zed', 'settings.json'),
    write: (key, dept) => {
      const p = path.join(os.homedir(), '.config', 'zed', 'settings.json');
      const cfg = readJSON(p);
      cfg.language_models = cfg.language_models || {};
      cfg.language_models.openai = { api_url: API_URL, available_models: [{ name: dept, max_tokens: 8192 }] };
      writeJSON(p, cfg);
      return p;
    },
    remove: () => {
      const p = path.join(os.homedir(), '.config', 'zed', 'settings.json');
      const cfg = readJSON(p);
      if (cfg.language_models) delete cfg.language_models.openai;
      writeJSON(p, cfg);
    },
  },
};

const DEPT_OPTIONS = [
  { label: 'adorbis/coder', desc: '— code generation, debugging (recommended)', value: 'adorbis/coder' },
  { label: 'adorbis/quick', desc: '— fast responses, simple Q&A',               value: 'adorbis/quick' },
  { label: 'adorbis/auto',  desc: '— smart routing, best model for your task',  value: 'adorbis/auto'  },
  { label: 'adorbis/write', desc: '— long-form writing, documentation',          value: 'adorbis/write' },
  { label: 'adorbis/reason',desc: '— math, logic, multi-step analysis',          value: 'adorbis/reason'},
];

// ── --status ──────────────────────────────────────────────────────────────────
async function cmdStatus() {
  banner();
  const cfg = loadAdorbisConfig();

  console.log(c.bold('  Current Adorbis configuration\n'));

  // API Key
  if (cfg.apiKey) {
    console.log(c.green(`  ✓ API Key:    ${cfg.apiKey.substring(0,16)}...`));
    console.log(c.dim (`  ✓ Department: ${cfg.department || 'adorbis/coder'}`));
  } else {
    console.log(c.yellow('  ✗ No API key configured. Run npx adorbis-init to set up.'));
  }

  console.log('');
  console.log(c.bold('  Configured tools:\n'));

  const configured = cfg.tools || [];
  const allTools = Object.keys(TOOLS);

  for (const toolId of allTools) {
    const tool = TOOLS[toolId];
    const isConfigured = configured.includes(toolId);
    const configPath = tool.configPath();
    const fileExists = fs.existsSync(configPath);

    if (isConfigured && fileExists) {
      console.log(c.green(`  ✓ ${tool.label.padEnd(14)}`) + c.dim(`${configPath}`));
    } else if (isConfigured && !fileExists) {
      console.log(c.yellow(`  ⚠ ${tool.label.padEnd(14)}`) + c.dim('config file missing — re-run --add'));
    } else {
      console.log(c.dim(`  · ${tool.label.padEnd(14)}not configured`));
    }
  }

  console.log('');
  console.log(c.dim('  Commands:'));
  console.log(c.dim('    npx adorbis-init --add <tool>    Add a tool'));
  console.log(c.dim('    npx adorbis-init --remove <tool> Remove a tool'));
  console.log(c.dim('    npx adorbis-init --update-key    Change API key'));
  console.log('');
}

// ── --add ─────────────────────────────────────────────────────────────────────
async function cmdAdd(toolId) {
  banner();
  const cfg = loadAdorbisConfig();

  if (!cfg.apiKey) {
    console.log(c.red('  ✗ No API key found. Run npx adorbis-init first.\n'));
    process.exit(1);
  }

  // If no tool specified, show picker
  if (!toolId) {
    const toolOptions = Object.entries(TOOLS).map(([id, t]) => ({ label: t.label, desc: t.desc, value: id }));
    const selected = await askSelect('  Which tool do you want to add?', toolOptions);
    if (selected.length === 0) { console.log(c.yellow('\n  Nothing selected.\n')); return; }
    for (const id of selected) await addTool(id, cfg);
  } else {
    await addTool(toolId, cfg);
  }
}

async function addTool(toolId, cfg) {
  const tool = TOOLS[toolId];
  if (!tool) {
    console.log(c.red(`  ✗ Unknown tool: ${toolId}`));
    console.log(c.dim(`  Available: ${Object.keys(TOOLS).join(', ')}\n`));
    return;
  }

  const dept = cfg.department || 'adorbis/coder';
  try {
    const configPath = tool.write(cfg.apiKey, dept);
    if (!cfg.tools) cfg.tools = [];
    if (!cfg.tools.includes(toolId)) cfg.tools.push(toolId);
    saveAdorbisConfig(cfg);
    console.log(c.green(`  ✓ ${tool.label} configured`) + c.dim(` → ${configPath}`));
    console.log(c.dim('  Restart your tool to pick up changes.\n'));
  } catch (err) {
    console.log(c.red(`  ✗ Failed: ${err.message}\n`));
  }
}

// ── --remove ──────────────────────────────────────────────────────────────────
async function cmdRemove(toolId) {
  banner();
  const cfg = loadAdorbisConfig();

  if (!toolId) {
    const configured = (cfg.tools || []).filter(id => TOOLS[id]);
    if (configured.length === 0) {
      console.log(c.yellow('  No tools are currently configured.\n'));
      return;
    }
    const toolOptions = configured.map(id => ({ label: TOOLS[id].label, desc: TOOLS[id].desc, value: id }));
    const selected = await askSelect('  Which tool do you want to remove?', toolOptions);
    if (selected.length === 0) { console.log(c.yellow('\n  Nothing selected.\n')); return; }
    for (const id of selected) removeTool(id, cfg);
  } else {
    removeTool(toolId, cfg);
  }
}

function removeTool(toolId, cfg) {
  const tool = TOOLS[toolId];
  if (!tool) {
    console.log(c.red(`  ✗ Unknown tool: ${toolId}\n`));
    return;
  }
  try {
    tool.remove();
    cfg.tools = (cfg.tools || []).filter(t => t !== toolId);
    saveAdorbisConfig(cfg);
    console.log(c.green(`  ✓ ${tool.label} removed`));
    console.log(c.dim('  Restart your tool to apply.\n'));
  } catch (err) {
    console.log(c.red(`  ✗ Failed to remove ${tool.label}: ${err.message}\n`));
  }
}

// ── --update-key ──────────────────────────────────────────────────────────────
async function cmdUpdateKey() {
  banner();
  const cfg = loadAdorbisConfig();

  console.log(c.bold('  Update API Key\n'));
  if (cfg.apiKey) {
    console.log(c.dim(`  Current key: ${cfg.apiKey.substring(0,16)}...\n`));
  }

  let key = '';
  while (true) {
    key = await ask(c.cyan('  New API key: '));
    if (!key) { console.log(c.red('  No key entered.\n')); continue; }
    process.stdout.write(c.dim('  Validating... '));
    const result = await validateKey(key);
    if (result.valid) {
      console.log(c.green('✓'));
      break;
    } else {
      console.log(c.red('✗'));
      console.log(c.red(`  ✗ ${result.error || 'Invalid key'}. Try again.\n`));
    }
  }

  cfg.apiKey = key;
  saveAdorbisConfig(cfg);

  // Re-write all configured tools with new key
  const configured = cfg.tools || [];
  if (configured.length > 0) {
    console.log('');
    console.log(c.bold('  Updating configured tools...\n'));
    for (const toolId of configured) {
      const tool = TOOLS[toolId];
      if (!tool) continue;
      try {
        tool.write(key, cfg.department || 'adorbis/coder');
        console.log(c.green(`  ✓ ${tool.label} updated`));
      } catch (err) {
        console.log(c.red(`  ✗ ${tool.label}: ${err.message}`));
      }
    }
  }

  console.log('');
  console.log(c.green(c.bold('  ✓ API key updated successfully!')));
  console.log(c.dim('  Restart your tools to pick up the new key.'));
  console.log('');
}

// ── Full wizard (default) ─────────────────────────────────────────────────────
async function cmdWizard() {
  banner();

  // Step 1: API Key
  console.log(c.bold('Step 1/3 — Connect your Adorbis API key'));
  console.log(c.dim('  Get a free key at https://ai.adorbistech.com\n'));

  let key = '';
  while (true) {
    key = await ask(c.cyan('  Paste your API key: '));
    if (!key) { console.log(c.red('  No key entered.\n')); continue; }
    process.stdout.write(c.dim('  Validating... '));
    const result = await validateKey(key);
    if (result.valid) {
      console.log(c.green('✓'));
      console.log(c.green('  ✓ API key connected successfully'));
      console.log('');
      break;
    } else {
      console.log(c.red('✗'));
      console.log(c.red(`  ✗ ${result.error || 'Invalid key'}. Try again.\n`));
    }
  }

  // Step 2: Tools
  console.log(c.bold('Step 2/3 — Select your AI coding tools'));
  console.log(c.dim('  Enter numbers separated by commas (e.g. 1,3)\n'));
  const toolOptions = Object.entries(TOOLS).map(([id, t]) => ({ label: t.label, desc: t.desc, value: id }));
  const selectedTools = await askSelect('  Which tools do you use?', toolOptions);
  if (selectedTools.length === 0) {
    console.log(c.yellow('\n  No tools selected. Exiting.\n'));
    process.exit(0);
  }

  // Step 3: Department
  console.log('');
  console.log(c.bold('Step 3/3 — Choose default model department'));
  console.log(c.dim('  This sets which Adorbis routing tier your tools use\n'));
  const deptSel = await askSelect('  Select department:', DEPT_OPTIONS);
  const dept = deptSel[0] || 'adorbis/coder';

  // Write configs
  console.log('');
  console.log(c.bold('  Writing configurations...\n'));

  for (const toolId of selectedTools) {
    const tool = TOOLS[toolId];
    try {
      const p = tool.write(key, dept);
      console.log(c.green(`  ✓ ${tool.label}`) + c.dim(` → ${p}`));
    } catch (err) {
      console.log(c.red(`  ✗ ${tool.label}: ${err.message}`));
    }
  }

  // Save to Adorbis config
  saveAdorbisConfig({ apiKey: key, department: dept, tools: selectedTools });

  console.log('');
  console.log(c.green(c.bold('  ✓ Adorbis AI configured! Restart your tools to apply.')));
  console.log('');
  console.log(c.dim('  Dashboard:  ') + c.cyan('https://ai.adorbistech.com/dashboard'));
  console.log(c.dim('  Docs:       ') + c.cyan('https://ai.adorbistech.com/docs'));
  console.log('');
  console.log(c.dim('  Manage your setup:'));
  console.log(c.dim('    npx adorbis-init --status        Check configuration'));
  console.log(c.dim('    npx adorbis-init --add <tool>    Add another tool'));
  console.log(c.dim('    npx adorbis-init --update-key    Change API key'));
  console.log('');
}

// ── Entry point ───────────────────────────────────────────────────────────────
async function main() {
  const args = process.argv.slice(2);
  const flag = args[0];
  const param = args[1];

  try {
    if (!flag || flag === '--wizard') return await cmdWizard();
    if (flag === '--status')          return await cmdStatus();
    if (flag === '--add')             return await cmdAdd(param);
    if (flag === '--remove')          return await cmdRemove(param);
    if (flag === '--update-key')      return await cmdUpdateKey();
    if (flag === '--help' || flag === '-h') return showHelp();

    console.log(c.red(`\n  Unknown flag: ${flag}`));
    console.log(c.dim('  Run npx adorbis-init --help for usage.\n'));
    process.exit(1);
  } catch (err) {
    console.error(c.red(`\n  Error: ${err.message}\n`));
    process.exit(1);
  }
}

main();
