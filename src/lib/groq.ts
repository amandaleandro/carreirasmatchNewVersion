export type GroqTask = 'resume' | 'diagnosis' | 'linkedin';
export type GroqMessage = { role: 'system' | 'user' | 'assistant'; content: string };

// llama-3.3-70b-versatile: maior janela de contexto (128k tokens) entre os modelos da Groq
const DEFAULT_GROQ_MODEL_BY_TASK: Record<GroqTask, string> = {
  resume: 'llama-3.3-70b-versatile',
  diagnosis: 'llama-3.3-70b-versatile',
  linkedin: 'llama-3.3-70b-versatile',
};

const GROQ_MODEL_ENV_BY_TASK: Record<GroqTask, string> = {
  resume: 'GROQ_MODEL_RESUME',
  diagnosis: 'GROQ_MODEL_DIAGNOSIS',
  linkedin: 'GROQ_MODEL_LINKEDIN',
};

function groqModelForTask(task: GroqTask): string {
  return process.env[GROQ_MODEL_ENV_BY_TASK[task]] || process.env.GROQ_MODEL_DEFAULT || DEFAULT_GROQ_MODEL_BY_TASK[task];
}

// gpt-4o: maior janela de contexto (128k tokens) entre os modelos usados como fallback na OpenAI
const DEFAULT_OPENAI_MODEL = 'gpt-4o';

function openaiModel(): string {
  return process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL;
}

type Provider = {
  name: string;
  apiKey: string | undefined;
  url: string;
  model: string;
};

function providers(task: GroqTask): Provider[] {
  return [
    { name: 'groq-1', apiKey: process.env.GROQ_API_KEY, url: 'https://api.groq.com/openai/v1/chat/completions', model: groqModelForTask(task) },
    { name: 'groq-2', apiKey: process.env.GROQ_API_KEY_2, url: 'https://api.groq.com/openai/v1/chat/completions', model: groqModelForTask(task) },
    { name: 'openai', apiKey: process.env.OPENAI_API_KEY, url: 'https://api.openai.com/v1/chat/completions', model: openaiModel() },
  ].filter((provider): provider is Provider & { apiKey: string } => Boolean(provider.apiKey));
}

async function requestChatCompletion(provider: Provider, messages: GroqMessage[]): Promise<Response> {
  return fetch(provider.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${provider.apiKey}`,
    },
    body: JSON.stringify({ model: provider.model, messages }),
  });
}

export async function callGroq(task: GroqTask, messages: GroqMessage[]): Promise<string> {
  const chain = providers(task);
  if (chain.length === 0) {
    throw new Error('Nenhuma API key de LLM configurada no .env (GROQ_API_KEY, GROQ_API_KEY_2 ou OPENAI_API_KEY)');
  }

  let lastError = '';

  for (const provider of chain) {
    const response = await requestChatCompletion(provider, messages);

    if (response.ok) {
      const data = await response.json();
      return data.choices?.[0]?.message?.content ?? '';
    }

    lastError = `${provider.name} error (${response.status}): ${await response.text()}`;
    // rate limit ou erro de auth: tenta o próximo provider da cadeia
    if (response.status !== 429 && response.status !== 401 && response.status !== 403) {
      break;
    }
  }

  throw new Error(lastError);
}
