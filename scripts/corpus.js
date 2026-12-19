/**
 * PRISMA — Corpus local curado e balanceado em português (720 frases curtas).
 * Cobre 6 classes: 0=Elogio, 1=Crítica, 2=Dúvida, 3=Urgência, 4=Técnico, 5=Neutro.
 * Sem duplicatas, com divisão estratificada determinística 85% treino / 15% validação.
 */

import { createRng } from '../src/ai/math.js';
import { INTENT_LABELS } from '../src/ai/config.js';

function uniqueAdd(set, list, text, label) {
  const clean = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!clean || set.has(clean)) return;
  set.add(clean);
  list.push({ text: clean, label, labelName: INTENT_LABELS[label] });
}

function buildClass0Elogio() {
  const subjects = [
    'esse app', 'o app', 'esse site', 'o sistema', 'a interface', 'o painel',
    'o código', 'esse projeto', 'a api', 'o fluxo', 'a tela', 'esse design',
    'o deploy', 'a atualização', 'o produto', 'o resultado',
  ];
  const verbs = ['ficou', 'tá', 'está', 'parece'];
  const advs = ['muito', 'bem', 'super', 'extremamente', ''];
  const adjs = [
    'bom', 'rápido', 'limpo', 'claro', 'bonito', 'leve', 'fluido', 'ótima',
    'ótimo', 'prático', 'incrível', 'estável', 'eficiente',
  ];

  const manual = [
    'esse app ficou muito bom',
    'o novo layout ficou incrível',
    'parabéns pelo trabalho no painel',
    'curti demais essa interface',
    'adoro usar esse sistema todo dia',
    'a resposta da api está voando',
    'nossa que código limpo e claro',
    'excelente trabalho nesse deploy',
    'gostei muito da nova versão',
    'ficou perfeito no celular',
    'o filtro ficou super ágil',
    'a busca está muito precisa',
    'amei a fluidez dessa tela',
    'essa atualização salvou meu dia',
    'tudo rodando liso e sem erro',
    'muito bom o desempenho do banco',
    'sensacional essa organização visual',
    'top demais esse fluxo novo',
    'show de bola essa entrega',
    'que experiência agradável de uso',
    'o carregamento ficou instantâneo',
    'muito boa a documentação nova',
    'ficou bem intuitivo para navegar',
    'aprovação total nesse design',
    'esse recurso ficou maravilhoso',
  ];

  const set = new Set();
  const out = [];
  for (const m of manual) uniqueAdd(set, out, m, 0);

  const rng = createRng(101);
  let tries = 0;
  while (out.length < 130 && tries < 4000) {
    tries++;
    const s = subjects[Math.floor(rng() * subjects.length)];
    const v = verbs[Math.floor(rng() * verbs.length)];
    const adv = advs[Math.floor(rng() * advs.length)];
    const adj = adjs[Math.floor(rng() * adjs.length)];
    const fem = s.startsWith('a ');
    if (fem && adj === 'ótimo') continue;
    if (!fem && adj === 'ótima') continue;
    const phrase = adv ? `${s} ${v} ${adv} ${adj}` : `${s} ${v} ${adj}`;
    uniqueAdd(set, out, phrase, 0);
  }
  return out;
}

function buildClass1Critica() {
  const subjects = [
    'esse app', 'o app', 'esse site', 'o sistema', 'a interface', 'o painel',
    'o código', 'a api', 'o fluxo', 'a tela', 'esse design', 'o deploy',
    'a atualização', 'o produto', 'o login', 'a busca',
  ];
  const negPairs = [
    'não ficou bom', 'não funciona bem', 'não carrega rápido', 'não abre direito',
    'não tá legal', 'não ficou claro', 'não salva nada', 'não gostei disso',
    'ficou muito ruim', 'ficou bem lento', 'tá meio confuso', 'está muito travado',
    'não vale a pena', 'nem parece pronto', 'nunca abre certo', 'sem resposta útil',
  ];

  const manual = [
    'esse app não ficou bom',
    'o site não ficou bom',
    'o sistema não tá bom',
    'esse app não está bom',
    'não ficou bom no celular',
    'não gostei da atualização nova',
    'essa interface não ficou clara',
    'o painel ficou lento demais',
    'odiei esse layout confuso',
    'esse botão não funciona direito',
    'a busca nunca traz nada útil',
    'o login vive falhando hoje',
    'essa tela ficou horrível',
    'não consigo salvar meu cadastro',
    'esse fluxo não faz sentido',
    'o código ficou bagunçado demais',
    'tudo está meio quebrado aqui',
    'não curti nada essa mudança',
    'a experiência está péssima',
    'esse filtro não filtra nada',
    'o carregamento está bem devagar',
    'nem carrega a página inicial',
    'essa versão piorou bastante',
    'sem condições de usar assim',
    'o desempenho não está bom',
    'a resposta ficou muito lenta',
    'esse erro não deveria existir',
    'não achei prático esse menu',
    'tá difícil entender essa tela',
    'não ficou nada bonito',
  ];

  const set = new Set();
  const out = [];
  for (const m of manual) uniqueAdd(set, out, m, 1);

  const rng = createRng(202);
  let tries = 0;
  while (out.length < 130 && tries < 4000) {
    tries++;
    const s = subjects[Math.floor(rng() * subjects.length)];
    const np = negPairs[Math.floor(rng() * negPairs.length)];
    uniqueAdd(set, out, `${s} ${np}`, 1);
  }
  return out;
}

function buildClass2Duvida() {
  const starters = [
    'como faço', 'como posso', 'qual é', 'onde fica', 'por que', 'quando vai',
    'alguém sabe', 'você sabe', 'como eu faço', 'tem como', 'dá para', 'o que é',
  ];
  const middles = [
    'deploy do banco', 'configurar o servidor', 'rodar o build', 'corrigir esse bug',
    'testar a api', 'atualizar o app', 'resetar o login', 'otimizar a query',
    'ver o log', 'subir essa versão', 'limpar o cache', 'usar esse recurso',
    'criar uma rota', 'mudar essa senha', 'instalar o pacote', 'debugar o erro',
  ];

  const manual = [
    'como faço deploy do banco',
    'onde vejo os logs do servidor',
    'por que a api retornou erro',
    'qual comando roda os testes',
    'como corrijo esse bug no login',
    'alguém sabe configurar o cache',
    'quando sai a nova atualização',
    'tem como reverter esse deploy',
    'o que significa esse código aqui',
    'dá para testar isso localmente',
    'onde configuro a chave do banco',
    'como aumento o limite da query',
    'qual pasta guarda os arquivos',
    'como funciona o token de acesso',
    'isso roda em qual porta',
    'posso mudar o nome do campo',
    'preciso reiniciar o servidor agora',
    'como conecto o front na api',
    'por que o build falhou ontem',
    'onde fica o botão de exportar',
    'como faço backup dos dados',
    'esse ajuste funciona no safari',
    'qual versão do node preciso',
    'como apago uma conta antiga',
    'alguém entende esse aviso aqui',
  ];

  const set = new Set();
  const out = [];
  for (const m of manual) uniqueAdd(set, out, m, 2);

  const rng = createRng(303);
  let tries = 0;
  while (out.length < 130 && tries < 4000) {
    tries++;
    const st = starters[Math.floor(rng() * starters.length)];
    const mid = middles[Math.floor(rng() * middles.length)];
    if ((st === 'qual é' || st === 'o que é') && mid.startsWith('configurar')) continue;
    uniqueAdd(set, out, `${st} ${mid}`, 2);
  }
  return out;
}

function buildClass3Urgencia() {
  const leads = ['socorro', 'urgente', 'alerta', 'ajuda', 'rápido', 'atenção', 'emergência', 'crítico'];
  const events = [
    'o servidor caiu agora', 'o banco parou já', 'a api caiu hoje', 'o site saiu do ar',
    'o login travou tudo', 'o deploy quebrou agora', 'deu erro fatal já', 'perdemos acesso ao painel',
    'a produção parou agora', 'o checkout não abre', 'o sistema congelou já', 'a fila travou tudo',
    'vazou erro crítico hoje', 'o app caiu para todos', 'acabou a memória já', 'timeout geral na api',
  ];

  const manual = [
    'socorro o servidor caiu agora',
    'urgente o banco saiu do ar',
    'preciso de ajuda já parou tudo',
    'o servidor caiu agora mesmo',
    'a produção quebrou faz cinco minutos',
    'alerta máximo erro crítico no login',
    'parou de responder agora urgente',
    'ninguém consegue acessar o sistema hoje',
    'socorro perdi os dados do deploy',
    'erro grave na api agora mesmo',
    'rápido o site está fora do ar',
    'emergência o pagamento travou agora',
    'clientes reclamando que caiu tudo',
    'cpu em cem por cento agora',
    'banco travado sem responder nada',
    'precisamos reverter isso agora já',
    'alerta o build de produção falhou',
    'crítico perda de conexão agora',
    'urgência máxima no servidor principal',
    'a tela ficou branca para todos',
    'corrige esse erro já por favor',
    'o serviço caiu de novo agora',
    'ajuda urgente travou o painel todo',
    'falha total no envio de dados',
    'situação crítica precisa agir já',
  ];

  const set = new Set();
  const out = [];
  for (const m of manual) uniqueAdd(set, out, m, 3);

  const rng = createRng(404);
  let tries = 0;
  while (out.length < 130 && tries < 4000) {
    tries++;
    const l = leads[Math.floor(rng() * leads.length)];
    const e = events[Math.floor(rng() * events.length)];
    uniqueAdd(set, out, `${l} ${e}`, 3);
  }
  return out;
}

function buildClass4Tecnico() {
  const verbs = [
    'executei', 'atualizei', 'refatorei', 'otimizei', 'configurei', 'adicionei',
    'migrei', 'compilei', 'validei', 'separei', 'ajustei', 'testei',
  ];
  const objs = [
    'o índice da query', 'a rota da api', 'o script de build', 'o schema do banco',
    'o hook do react', 'o arquivo de log', 'o token de login', 'o pipeline de deploy',
    'o cache do servidor', 'a função de busca', 'o módulo de código', 'a validação do form',
    'o bundle final', 'a política de cors', 'o teste unitário', 'o worker local',
  ];

  const manual = [
    'otimizei a query principal do banco',
    'o build passou sem nenhum warning',
    'subi o patch na branch principal',
    'adicionei índice na tabela de login',
    'a api retorna json com status',
    'refatorei o estado do formulário',
    'criei migração para os novos campos',
    'o log mostra latência de vinte',
    'configurei cache local na rota',
    'corrigi vazamento de memória no loop',
    'ativei compressão gzip no servidor',
    'troquei o timeout padrão da requisição',
    'rodando testes de integração no ci',
    'a função agora evita cópia extra',
    'documentei o contrato da interface',
    'ajustei a máscara do campo numérico',
    'usei seed fixa no script local',
    'o parser valida caracteres utf8',
    'a matriz de atenção tem duas cabeças',
    'diminui o tamanho final do pacote',
    'separei configuração da lógica de dados',
    'implementei fila simples para eventos',
    'o deploy usa variáveis locais seguras',
    'validei o gradiente com diferenças finitas',
    'removi dependências antigas do projeto',
  ];

  const set = new Set();
  const out = [];
  for (const m of manual) uniqueAdd(set, out, m, 4);

  const rng = createRng(505);
  let tries = 0;
  while (out.length < 130 && tries < 4000) {
    tries++;
    const v = verbs[Math.floor(rng() * verbs.length)];
    const o = objs[Math.floor(rng() * objs.length)];
    uniqueAdd(set, out, `${v} ${o}`, 4);
  }
  return out;
}

function buildClass5Neutro() {
  const leads = [
    'talvez eu', 'amanhã eu', 'depois eu', 'mais tarde', 'provavelmente',
    'penso em', 'quem sabe', 'pode ser', 'eu vou', 'vou ver',
  ];
  const actions = [
    'teste isso amanhã', 'olhe o arquivo depois', 'revise a lista hoje', 'mande mensagem cedo',
    'leia essa nota logo', 'faça uma pausa agora', 'veja o horário antes', 'salve o link aqui',
    'tome um café depois', 'mude a ordem amanhã', 'confira a agenda hoje', 'volte aqui mais tarde',
    'compare os dados depois', 'anote essa ideia aqui', 'abra o relatório amanhã', 'escreva um resumo logo',
  ];

  const manual = [
    'talvez eu teste isso amanhã',
    'amanhã eu olho essa tarefa',
    'depois a gente conversa melhor',
    'vou tomar um café agora',
    'deixei o arquivo na pasta certa',
    'a reunião ficou para quinta',
    'estou pensando nessa proposta ainda',
    'hoje o clima está tranquilo aqui',
    'cheguei em casa faz pouco tempo',
    'vou almoçar e volto logo',
    'salvei o link para ler depois',
    'pode deixar que eu anoto isso',
    'mais tarde reviso a apresentação',
    'tenho duas reuniões pela manhã',
    'acho que vou sair mais cedo',
    'estou ouvindo música enquanto trabalho',
    'ainda não decidi qual opção seguir',
    'mandei o resumo no grupo ontem',
    'vou caminhar no fim da tarde',
    'combinamos de revisar na segunda',
    'vi a mensagem mas respondo depois',
    'o prazo final é sexta feira',
    'talvez mude o texto no rascunho',
    'preciso organizar minha mesa hoje',
    'nada novo por aqui por enquanto',
  ];

  const set = new Set();
  const out = [];
  for (const m of manual) uniqueAdd(set, out, m, 5);

  const rng = createRng(606);
  let tries = 0;
  while (out.length < 130 && tries < 4000) {
    tries++;
    const l = leads[Math.floor(rng() * leads.length)];
    const a = actions[Math.floor(rng() * actions.length)];
    if (l === 'pode ser' && a.startsWith('teste')) continue;
    uniqueAdd(set, out, `${l} ${a}`, 5);
  }
  return out;
}

export function generateCorpus(seed = 42, valRatio = 0.15) {
  const byClass = [
    buildClass0Elogio(),
    buildClass1Critica(),
    buildClass2Duvida(),
    buildClass3Urgencia(),
    buildClass4Tecnico(),
    buildClass5Neutro(),
  ];

  // Mantém presets no conjunto de treino para garantir bom comportamento didático?
  // Não: para honestidade científica, eles são embaralhados normalmente como qualquer frase!
  const rng = createRng(seed);
  const train = [];
  const val = [];

  for (const items of byClass) {
    const arr = [...items];
    // Fisher-Yates determinístico
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const valCount = Math.max(1, Math.round(arr.length * valRatio));
    val.push(...arr.slice(0, valCount));
    train.push(...arr.slice(valCount));
  }

  return {
    all: [...train, ...val],
    train,
    val,
    stats: {
      total: train.length + val.length,
      trainCount: train.length,
      valCount: val.length,
      perClass: byClass.map((c, idx) => ({
        id: idx,
        label: INTENT_LABELS[idx],
        count: c.length,
      })),
    },
  };
}
