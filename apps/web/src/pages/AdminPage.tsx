import { useEffect, useState } from 'react';
import { Download, Layers, LogOut, Plus, Shield, Trash2, Upload } from 'lucide-react';
import type { DeckDetail, DeckSummary } from '@amigos/shared';
import { Header } from '../components/Header';
import { api } from '../lib/api';

export function AdminPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminUser, setAdminUser] = useState<string | null>(null);

  const [username, setUsername] = useState('arthur');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [decks, setDecks] = useState<DeckSummary[]>([]);
  const [selectedDeck, setSelectedDeck] = useState<DeckDetail | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showNewDeck, setShowNewDeck] = useState(false);
  const [deckName, setDeckName] = useState('');
  const [deckDesc, setDeckDesc] = useState('');
  const [deckLang, setDeckLang] = useState('pt-BR');
  const [deckTag, setDeckTag] = useState('Custom');

  const [questionText, setQuestionText] = useState('');

  const [showImport, setShowImport] = useState(false);
  const [importFormat, setImportFormat] = useState<'json' | 'csv'>('json');
  const [importContent, setImportContent] = useState('');

  const loadDecks = async (selectId?: number) => {
    const res = await api.adminListDecks();
    setDecks(res.decks);
    const targetId = selectId ?? selectedDeck?.id ?? res.decks[0]?.id;
    if (targetId) {
      const detail = await api.adminGetDeck(targetId);
      setSelectedDeck(detail.deck);
    } else {
      setSelectedDeck(null);
    }
  };

  useEffect(() => {
    api
      .adminMe()
      .then((res) => {
        setAuthenticated(res.authenticated);
        setAdminUser(res.username);
        if (res.authenticated) void loadDecks();
      })
      .finally(() => setAuthChecked(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = await api.adminLogin(username, password);
      setAuthenticated(true);
      setAdminUser(res.username);
      setPassword('');
      await loadDecks();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erro ao entrar.');
    }
  };

  const handleLogout = async () => {
    await api.adminLogout();
    setAuthenticated(false);
    setAdminUser(null);
    setSelectedDeck(null);
  };

  const handleCreateDeck = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res = await api.adminCreateDeck({
        name: deckName,
        description: deckDesc,
        language: deckLang,
        tag: deckTag,
        isActive: true,
      });
      setDeckName('');
      setDeckDesc('');
      setShowNewDeck(false);
      setStatusMsg(`Baralho "${res.deck.name}" criado!`);
      await loadDecks(res.deck.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao criar baralho.');
    }
  };

  const handleToggleDeckActive = async (deck: DeckDetail) => {
    try {
      await api.adminUpdateDeck(deck.id, {
        name: deck.name,
        description: deck.description,
        language: deck.language,
        tag: deck.tag,
        isActive: !deck.isActive,
      });
      await loadDecks(deck.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao atualizar baralho.');
    }
  };

  const handleDeleteDeck = async (deckId: number) => {
    try {
      await api.adminDeleteDeck(deckId);
      setSelectedDeck(null);
      setStatusMsg('Baralho removido.');
      await loadDecks();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao remover baralho.');
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeck || !questionText.trim()) return;
    setErrorMsg(null);
    try {
      await api.adminAddQuestion(selectedDeck.id, questionText.trim());
      setQuestionText('');
      setStatusMsg('Pergunta adicionada!');
      await loadDecks(selectedDeck.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao adicionar pergunta.');
    }
  };

  const handleDeleteQuestion = async (questionId: number) => {
    if (!selectedDeck) return;
    setErrorMsg(null);
    try {
      await api.adminDeleteQuestion(questionId);
      setStatusMsg('Pergunta removida.');
      await loadDecks(selectedDeck.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao remover pergunta.');
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeck) return;
    setErrorMsg(null);
    try {
      const res = await api.adminImportQuestions(selectedDeck.id, importFormat, importContent);
      setShowImport(false);
      setImportContent('');
      setStatusMsg(`${res.added} pergunta(s) importada(s) com sucesso!`);
      await loadDecks(selectedDeck.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro na importação.');
    }
  };

  const handleExport = async () => {
    if (!selectedDeck) return;
    const data = await api.adminExportDeck(selectedDeck.id);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedDeck.slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <div className="flex flex-1 items-center justify-center text-sm text-zinc-400">
          Verificando sessão...
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-12">
          <div className="glass-panel w-full rounded-3xl p-6">
            <div className="flex items-center gap-2 text-rose-400">
              <Shield className="h-5 w-5" />
              <h1 className="font-display text-xl font-bold text-white">Painel Administrativo</h1>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Faça login para criar e gerenciar baralhos de perguntas do Amigos de Merda.
            </p>

            {authError && (
              <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {authError}
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-5 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-zinc-400">
                  Usuário
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  data-testid="admin-username"
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white outline-none focus:border-rose-400"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase text-zinc-400">
                  Senha
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  data-testid="admin-password"
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white outline-none focus:border-rose-400"
                />
              </div>
              <button
                type="submit"
                data-testid="admin-login-submit"
                className="w-full rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 py-3 font-display text-sm font-bold text-white shadow-lg hover:brightness-110 cursor-pointer"
              >
                Entrar no Painel
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Gerenciador de Baralhos</h1>
            <p className="text-xs text-zinc-400">
              Conectado como <span className="text-amber-300">{adminUser}</span> • Baralhos ativos
              ficam disponíveis imediatamente nas salas.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewDeck((v) => !v)}
              data-testid="new-deck-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Novo Baralho
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-white/10 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-medium text-emerald-200">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-medium text-rose-200">
            {errorMsg}
          </div>
        )}

        {showNewDeck && (
          <form
            onSubmit={handleCreateDeck}
            className="glass-panel mb-6 grid gap-4 rounded-3xl p-5 sm:grid-cols-2 lg:grid-cols-5"
          >
            <input
              type="text"
              required
              value={deckName}
              onChange={(e) => setDeckName(e.target.value)}
              placeholder="Nome do baralho"
              data-testid="new-deck-name"
              className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-rose-400"
            />
            <input
              type="text"
              value={deckDesc}
              onChange={(e) => setDeckDesc(e.target.value)}
              placeholder="Descrição curta"
              data-testid="new-deck-desc"
              className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-rose-400 lg:col-span-2"
            />
            <input
              type="text"
              value={deckTag}
              onChange={(e) => setDeckTag(e.target.value)}
              placeholder="Tag (ex: Turma)"
              className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-rose-400"
            />
            <div className="flex gap-2">
              <select
                value={deckLang}
                onChange={(e) => setDeckLang(e.target.value)}
                className="rounded-xl border border-white/10 bg-black/40 px-2 py-2 text-xs text-white outline-none"
              >
                <option value="pt-BR">PT-BR</option>
                <option value="pt-PT">PT-PT</option>
              </select>
              <button
                type="submit"
                data-testid="new-deck-submit"
                className="flex-1 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400 cursor-pointer"
              >
                Criar
              </button>
            </div>
          </form>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <aside className="glass-panel rounded-3xl p-4 lg:col-span-4 space-y-2">
            <div className="flex items-center gap-2 px-2 pb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
              <Layers className="h-4 w-4 text-rose-400" />
              Baralhos ({decks.length})
            </div>
            {decks.map((d) => {
              const active = selectedDeck?.id === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => void loadDecks(d.id)}
                  className={`w-full rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                    active
                      ? 'border-amber-400/60 bg-rose-500/15'
                      : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white">{d.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        d.isActive
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-zinc-700 text-zinc-300'
                      }`}
                    >
                      {d.isActive ? 'Ativo' : 'Oculto'}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-[11px] text-zinc-400">
                    <span>{d.questionCount} perguntas</span>
                    <span>•</span>
                    <span>{d.tag}</span>
                  </div>
                </button>
              );
            })}
          </aside>

          <section className="glass-panel rounded-3xl p-6 lg:col-span-8">
            {selectedDeck ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      {selectedDeck.name}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-400">
                      {selectedDeck.description || 'Sem descrição'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleDeckActive(selectedDeck)}
                      className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/10 cursor-pointer"
                    >
                      {selectedDeck.isActive ? 'Desativar' : 'Ativar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowImport(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Importar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExport()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/10 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Exportar
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteDeck(selectedDeck.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Excluir
                    </button>
                  </div>
                </div>

                <form onSubmit={handleAddQuestion} className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    maxLength={260}
                    placeholder="Ex: Quem da mesa seria o primeiro a sumir com o dinheiro do grupo?"
                    data-testid="new-question-text"
                    className="flex-1 rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white outline-none focus:border-rose-400"
                  />
                  <button
                    type="submit"
                    data-testid="add-question-submit"
                    className="rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                  >
                    Adicionar Pergunta
                  </button>
                </form>

                <div>
                  <h3 className="mb-3 font-display text-sm font-bold text-amber-200">
                    Perguntas ({selectedDeck.questions.length})
                  </h3>
                  <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                    {selectedDeck.questions.map((q) => (
                      <div
                        key={q.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/25 bg-[#160a0e] p-3.5 text-xs text-zinc-100"
                      >
                        <p className="leading-snug">{q.text}</p>
                        <button
                          type="button"
                          onClick={() => void handleDeleteQuestion(q.id)}
                          className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                          title="Remover pergunta"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-zinc-400">
                Selecione um baralho à esquerda ou crie um novo baralho.
              </div>
            )}
          </section>
        </div>
      </main>

      {showImport && selectedDeck && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-lg rounded-3xl p-6">
            <h3 className="font-display text-lg font-bold text-white">
              Importar Perguntas em "{selectedDeck.name}"
            </h3>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setImportFormat('json')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  importFormat === 'json' ? 'bg-rose-600 text-white' : 'bg-white/5 text-zinc-400'
                }`}
              >
                JSON
              </button>
              <button
                type="button"
                onClick={() => setImportFormat('csv')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  importFormat === 'csv' ? 'bg-rose-600 text-white' : 'bg-white/5 text-zinc-400'
                }`}
              >
                CSV / Linhas
              </button>
            </div>
            <p className="mt-2 text-[11px] text-zinc-400">
              {importFormat === 'json'
                ? 'Cole um JSON no formato ["Pergunta 1", "Pergunta 2"] ou { "questions": [...] }'
                : 'Cole uma pergunta por linha.'}
            </p>
            <form onSubmit={handleImport} className="mt-3 space-y-4">
              <textarea
                rows={7}
                required
                value={importContent}
                onChange={(e) => setImportContent(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/50 p-3 font-mono text-xs text-white outline-none focus:border-rose-400"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowImport(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                >
                  Importar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
