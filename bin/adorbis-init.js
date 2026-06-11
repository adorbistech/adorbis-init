#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const readline = require('readline');

const c = {
  cyan:   (s) => `\x1b[36m${s}\x1b[0m`,
  green:  (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  red:    (s) => `\x1b[31m${s}\x1b[0m`,
  bold:   (s) => `\x1b[1m${s}\x1b[0m`,
  dim:    (s) => `\x1b[2m${s}\x1b[0m`,
};

const BASE_URL = 'https://api.adorbistech.com';
const API_URL  = `${BASE_URL}/v1`;

function banner() {
  console.log('');
  console.log(c.cyan(c.bold('  ╔═══════════════════════════════════════╗')));
  console.log(c.cyan(c.bold('  ║         ADORBIS AI — adorbis-init     ║')));
  console.log(c.cyan(c.bold('  ╚═══════════════════════════════════════╝')));
  console.log(c.dim('  One key. Every model. Auto-routed.'));
  console.log('');
}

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

function validateKey(key) {
  return new Promise((resolve) => {
    const body = JSON.stringify({
      model: 'adorbis/quick',
      messages: [{ role: 'user', content: 'hi' }],
      max_tokens: 1
    });
    const req = https.request({
      hostname: 'api.adorbistech.com',
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + key,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
      },
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve({ valid: true, credits: 0, plan: 'active', email: '' });
        } else {
          resolve({ valid: false, error: `Status ${res.statusCode}` });
        }
      });
    });
    req.on('error', (e) => resolve({ valid: false, error: e.message }));
    req.setTimeout(12000, () => { req.destroy(); resolve({ valid: false, error: 'Timeout' }); });
    req.write(body);
    req.end();
  });
}

function ensureDir(p) { if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true }); }
function readJSON(p)  { if (!fs.existsSync(p)) return {}; try { return JSON.parse(fs.readFileSync(p,'utf8')); } catch { return {}; } }
function writeJSON(p, d) { ensureDir(path.dirname(p)); fs.writeFileSync(p, JSON.stringify(d,null,2), 'utf8'); }

const TOOLS = {
  cline: {
    label: 'Cline', desc: '(VS Code AI agent)',
    configure: (key, dept) => {
      const p = path.join(os.homedir(), '.vscode', 'settings.json');
      const s = readJSON(p);
      s['cline.apiProvider'] = 'openai-native';
      s['cline.openAiApiKey'] = key;
      s['cline.openAiBaseUrl'] = API_URL;
      s['cline.openAiModelId'] = dept;
      writeJSON(p, s); return p;
    },
  },
  cursor: {
    label: 'Cursor', desc: '(AI code editor)',
    configure: (key, dept) => {
      const p = path.join(os.homedir(), '.cursor', 'settings.json');
      const s = readJSON(p);
      s['openai.apiKey'] = key;
      s['openai.baseUrl'] = API_URL;
      writeJSON(p, s); return p;
    },
  },
  continue: {
    label: 'Continue', desc: '(VS Code/JetBrains assistant)',
    configure: (key, dept) => {
      const p = path.join(os.homedir(), '.continue', 'config.json');
      const cfg = readJSON(p);
      if (!cfg.models) cfg.models = [];
      const entry = { title: 'Adorbis AI', provider: 'openai', model: dept, apiKey: key, apiBase: API_URL };
      const idx = cfg.models.findIndex(m => m.title === 'Adorbis AI');
      if (idx >= 0) cfg.models[idx] = entry; else cfg.models.unshift(entry);
      writeJSON(p, cfg); return p;
    },
  },
  'claude-code': {
    label: 'Claude Code', desc: '(Anthropic agentic CLI)',
    configure: (key) => {
      const p = path.join(os.homedir(), '.claude', 'settings.json');
      const cfg = readJSON(p);
      cfg.ANTHROPIC_BASE_URL = BASE_URL;
      cfg.ANTHROPIC_API_KEY = key;
      writeJSON(p, cfg); return p;
    },
  },
  aider: {
    label: 'Aider', desc: '(terminal pair programmer)',
    configure: (key, dept) => {
      const p = path.join(os.homedir(), '.aider.conf.yml');
      fs.writeFileSync(p, `# Adorbis AI\nopenai-api-key: ${key}\nopenai-api-base: ${API_URL}\nmodel: ${dept}\n`, 'utf8');
      return p;
    },
  },
  roo: {
    label: 'Roo Code', desc: '(Cline fork)',
    configure: (key) => {
      const p = path.join(os.homedir(), '.vscode', 'settings.json');
      const s = readJSON(p);
      s['roo-cline.apiProvider'] = 'anthropic';
      s['roo-cline.anthropicApiKey'] = key;
      s['roo-cline.anthropicBaseUrl'] = BASE_URL;
      writeJSON(p, s); return p;
    },
  },
  opencode: {
    label: 'OpenCode', desc: '(SST coding agent)',
    configure: (key) => {
      const p = path.join(os.homedir(), '.config', 'opencode', 'config.json');
      writeJSON(p, { provider: 'anthropic', model: 'claude-sonnet-4-6', anthropic: { apiKey: key, baseURL: `${BASE_URL}/v1` } });
      return p;
    },
  },
  zed: {
    label: 'Zed', desc: '(fast multiplayer editor)',
    configure: (key, dept) => {
      const p = path.join(os.homedir(), '.config', 'zed', 'settings.json');
      const cfg = readJSON(p);
      cfg.language_models = cfg.language_models || {};
      cfg.language_models.openai = { api_url: API_URL, available_models: [{ name: dept, max_tokens: 8192 }] };
      writeJSON(p, cfg); return p;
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

async function main() {
  banner();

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

  console.log(c.bold('Step 2/3 — Select your AI coding tools'));
  console.log(c.dim('  Enter numbers separated by commas (e.g. 1,3)\n'));
  const toolKeys = Object.keys(TOOLS);
  const toolOptions = toolKeys.map(k => ({ label: TOOLS[k].label, desc: TOOLS[k].desc, value: k }));
  const selectedTools = await askSelect('  Which tools do you use?', toolOptions);
  if (selectedTools.length === 0) { console.log(c.yellow('\n  No tools selected. Exiting.\n')); process.exit(0); }

  console.log('');
  console.log(c.bold('Step 3/3 — Choose default model department'));
  console.log(c.dim('  This sets which Adorbis routing tier your tools use\n'));
  const deptSel = await askSelect('  Select department:', DEPT_OPTIONS);
  const dept = deptSel[0] || 'adorbis/coder';

  console.log('');
  console.log(c.bold('  Writing configurations...\n'));
  for (const toolId of selectedTools) {
    const tool = TOOLS[toolId];
    try {
      const p = tool.configure(key, dept);
      console.log(c.green(`  ✓ ${tool.label}`) + c.dim(` → ${p}`));
    } catch (err) {
      console.log(c.red(`  ✗ ${tool.label}: ${err.message}`));
    }
  }

  console.log('');
  console.log(c.green(c.bold('  ✓ Adorbis AI configured! Restart your tools to apply.')));
  console.log('');
  console.log(c.dim('  Dashboard: ') + c.cyan('https://ai.adorbistech.com/dashboard'));
  console.log(c.dim('  Docs:      ') + c.cyan('https://ai.adorbistech.com/docs'));
  console.log('');
}

main().catch(err => { console.error(c.red('\n  Error: ' + err.message)); process.exit(1); });