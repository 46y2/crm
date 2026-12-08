import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowCounterclockwise,
  ArrowRepeat,
  CheckCircle,
  ExclamationTriangle,
  PencilSquare,
  PlusCircle,
  Send,
  ShieldCheck,
  Stars,
  Trash,
  XLg,
} from 'react-bootstrap-icons';
import { confirmSiwaProposal, sendSiwaChatMessage } from '../services/cloudApi';
import type {
  AppData,
  NavViewId,
  SiwaActionProposal,
  SiwaChatMessage,
} from '../types';

interface SiwaAgentWidgetProps {
  isAuthenticated: boolean;
  canUseAgent: boolean;
  userName: string;
  userRole: string;
  activeView: NavViewId;
  onOpenLogin: () => void;
  onDataUpdated: (data: AppData, message: string) => void;
  onNotify: (message: string, type: 'success' | 'warning' | 'info' | 'error') => void;
}

const SIWA_AVATAR_URL = `${import.meta.env.BASE_URL}assets/aistudio/Designer_9cbb8221.png`;

const STARTER_PROMPTS = [
  'Dame un resumen ejecutivo del CRM y los próximos hitos',
  '¿Qué proyectos activos están en curso y cuál es su próximo paso?',
  '¿Hay correos o leads pendientes en A revisar?',
  'Ayúdame a agendar un hito de seguimiento para mañana',
];

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`b-${keyIdx++}`} className="font-bold text-[var(--ink-primary)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={`c-${keyIdx++}`}
          className="px-1 py-0.5 rounded bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[11px] font-mono"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function SafeMarkdown({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let blockKey = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${blockKey++}`} className="list-disc pl-4 space-y-1 my-1">
        {listItems.map((item, idx) => (
          <li key={`li-${idx}`} className="leading-relaxed">
            {renderInlineMarkdown(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }
    const bulletMatch = line.match(/^[-*•]\s+(.+)$/) || line.match(/^\d+[.)]\s+(.+)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      continue;
    }
    flushList();
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <p key={`h-${blockKey++}`} className="font-bold text-[var(--ink-primary)] pt-1">
          {renderInlineMarkdown(headingMatch[1])}
        </p>
      );
      continue;
    }
    blocks.push(
      <p key={`p-${blockKey++}`} className="leading-relaxed">
        {renderInlineMarkdown(line)}
      </p>
    );
  }
  flushList();

  return <div className="space-y-1.5 text-[12.5px]">{blocks}</div>;
}

export const SiwaAgentWidget: React.FC<SiwaAgentWidgetProps> = ({
  isAuthenticated,
  canUseAgent,
  userName,
  userRole,
  activeView,
  onOpenLogin,
  onDataUpdated,
  onNotify,
}) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<SiwaChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [open, messages, sending]);

  useEffect(() => {
    if (open && isAuthenticated && canUseAgent) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 80);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [open, isAuthenticated, canUseAgent]);

  if (isAuthenticated && !canUseAgent) {
    return null;
  }

  const updateProposalInMessages = (
    proposalId: string,
    patch: Partial<SiwaActionProposal>
  ) => {
    setMessages((prev) =>
      prev.map((m) =>
        !m.proposals?.length
          ? m
          : {
              ...m,
              proposals: m.proposals.map((p) =>
                p.proposalId === proposalId ? { ...p, ...patch } : p
              ),
            }
      )
    );
  };

  const handleSend = async (overrideText?: string) => {
    const clean = (overrideText ?? inputText).trim();
    if (!clean || sending || !isAuthenticated) return;

    const userMsg: SiwaChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
      createdAt: new Date().toISOString(),
    };

    const historyPayload = messages
      .filter((m) => !m.error && m.text.trim())
      .slice(-10)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInputText('');
    setSending(true);

    try {
      const res = await sendSiwaChatMessage({
        message: clean,
        history: historyPayload,
        activeView,
      });

      const assistantMsg: SiwaChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: res.reply,
        createdAt: new Date().toISOString(),
        proposals: res.proposals,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errText =
        err instanceof Error ? err.message : 'No se pudo obtener respuesta de Siwa.';
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: errText,
          createdAt: new Date().toISOString(),
          error: errText,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleProposalAction = async (
    proposal: SiwaActionProposal,
    action: 'confirm' | 'cancel'
  ) => {
    if (confirmingId) return;
    setConfirmingId(proposal.proposalId);
    try {
      const res = await confirmSiwaProposal({
        proposalId: proposal.proposalId,
        action,
      });
      if (action === 'cancel' || res.cancelled) {
        updateProposalInMessages(proposal.proposalId, {
          status: 'cancelled',
          resultMessage: res.message,
        });
        onNotify(res.message || 'Acción cancelada.', 'info');
      } else {
        updateProposalInMessages(proposal.proposalId, {
          status: 'confirmed',
          resultMessage: res.message,
        });
        if (res.data) {
          onDataUpdated(res.data, res.message);
        } else {
          onNotify(res.message, 'success');
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo procesar la confirmación.';
      if (msg.toLowerCase().includes('expir')) {
        updateProposalInMessages(proposal.proposalId, {
          status: 'expired',
          resultMessage: msg,
        });
      }
      onNotify(msg, 'error');
    } finally {
      setConfirmingId(null);
    }
  };

  const handleResetChat = () => {
    setMessages([]);
    setInputText('');
  };

  if (!open) {
    return (
      <div className="no-print fixed bottom-24 right-3 md:bottom-4 md:right-6 z-40 group">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir asistente Siwa"
          title="Siwa · Asistente CRM"
          className="relative w-[52px] h-[52px] rounded-full overflow-hidden shadow-[0_0_15px_rgba(255,255,255,0.48),0_4px_14px_rgba(15,23,42,0.3)] dark:shadow-[0_0_16px_rgba(255,255,255,0.45)] hover:shadow-[0_0_22px_rgba(255,255,255,0.72),0_6px_18px_rgba(15,23,42,0.35)] dark:hover:shadow-[0_0_22px_rgba(255,255,255,0.68)] hover:scale-105 transition-all cursor-pointer block"
        >
          <img
            src={SIWA_AVATAR_URL}
            alt="Siwa"
            className="w-full h-full object-cover object-top"
          />
        </button>
        <span
          role="tooltip"
          className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute right-full mr-2.5 top-1/2 -translate-y-1/2 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-lg text-[11px] font-semibold text-[var(--ink-primary)]"
        >
          Siwa · Asistente CRM
        </span>
      </div>
    );
  }

  return (
    <section
      aria-label="Asistente IA Siwa"
      className="no-print fixed bottom-24 right-3 md:bottom-6 md:right-6 z-40 w-[calc(100vw-1.5rem)] sm:w-[430px] h-[min(640px,80vh)] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <header className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-well)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-surface)] shrink-0">
            <img
              src={SIWA_AVATAR_URL}
              alt="Siwa"
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-extrabold text-[var(--ink-primary)] truncate">
                Siwa
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-[#BFB2EA]">
                IA CRM
              </span>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)] truncate">
              {isAuthenticated
                ? `Conectada · Perfil ${userRole}`
                : 'Inicia sesión para consultas en vivo'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleResetChat}
              title="Nueva conversación"
              aria-label="Nueva conversación"
              className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <ArrowCounterclockwise className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            title="Minimizar Siwa"
            aria-label="Cerrar asistente Siwa"
            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <XLg className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-3.5 space-y-3">
        {!isAuthenticated ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-3">
            <div className="w-16 h-16 rounded-full overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-well)]">
              <img
                src={SIWA_AVATAR_URL}
                alt="Siwa"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-[var(--ink-primary)]">
                Hola, soy Siwa
              </p>
              <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                Inicia sesión con Google para consultar clientes, proyectos y agenda en tiempo real o preparar cambios con confirmación previa.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenLogin}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
            >
              Iniciar sesión con Google
            </button>
          </div>
        ) : messages.length === 0 ? (
          <div className="space-y-3.5">
            <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--ink-primary)]">
                <Stars className="w-3.5 h-3.5 text-indigo-500 dark:text-[#BFB2EA]" />
                <span>Hola {userName.split(' ')[0] || 'Consultor'}, ¿en qué te ayudo?</span>
              </div>
              <p className="text-[11.5px] text-[var(--ink-secondary)] leading-relaxed">
                Puedo responder consultas, armar resúmenes ejecutivos y preparar altas, ediciones o eliminaciones dentro de tus módulos habilitados.
              </p>
              <div className="flex items-center gap-1.5 text-[10.5px] text-[var(--ink-muted)] pt-0.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Toda escritura o eliminación muestra primero un resumen para tu confirmación.</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] px-0.5">
                Consultas rápidas
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSend(prompt)}
                    className="text-left px-3 py-2 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11.5px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col gap-2 ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs ${
                    isUser
                      ? 'bg-indigo-600 text-white rounded-br-sm'
                      : msg.error
                      ? 'bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-bl-sm'
                      : 'bg-[var(--bg-well)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] rounded-bl-sm'
                  }`}
                >
                  {isUser ? (
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                  ) : (
                    <SafeMarkdown text={msg.text} />
                  )}
                </div>

                {/* Action Confirmation Cards */}
                {msg.proposals &&
                  msg.proposals.length > 0 &&
                  msg.proposals.map((prop) => {
                    const isPending = !prop.status || prop.status === 'pending';
                    const isConfirmed = prop.status === 'confirmed';
                    const isCancelled = prop.status === 'cancelled';
                    const isExpired = prop.status === 'expired';
                    const isBusy = confirmingId === prop.proposalId;

                    const ActionIcon =
                      prop.action === 'delete'
                        ? Trash
                        : prop.action === 'update'
                        ? PencilSquare
                        : PlusCircle;

                    const actionBadgeClass =
                      prop.action === 'delete'
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        : prop.action === 'update'
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';

                    const actionTitle =
                      prop.action === 'delete'
                        ? 'Eliminar registro'
                        : prop.action === 'update'
                        ? 'Editar registro'
                        : 'Crear registro';

                    return (
                      <div
                        key={prop.proposalId}
                        className={`w-full rounded-xl border p-3 space-y-2.5 ${
                          prop.isDestructive
                            ? 'bg-rose-500/5 border-rose-500/35'
                            : 'bg-[var(--bg-well)] border-indigo-500/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${actionBadgeClass}`}
                          >
                            <ActionIcon className="w-3 h-3" />
                            <span>{actionTitle}</span>
                          </span>
                          <span className="text-[10.5px] font-semibold text-[var(--ink-muted)] truncate">
                            {prop.entityLabel}
                          </span>
                        </div>

                        <p className="text-xs font-semibold text-[var(--ink-primary)] leading-snug">
                          {prop.summary}
                        </p>

                        {prop.fields.length > 0 && (
                          <div className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
                            {prop.fields.map((f, idx) => (
                              <div
                                key={`${prop.proposalId}-f-${idx}`}
                                className="px-2.5 py-1.5 flex items-baseline justify-between gap-2 text-[11px]"
                              >
                                <span className="text-[var(--ink-muted)] font-medium shrink-0">
                                  {f.label}
                                </span>
                                <span className="text-right text-[var(--ink-primary)] break-words min-w-0">
                                  {f.before !== undefined ? (
                                    <>
                                      <span className="line-through text-[var(--ink-muted)] mr-1.5">
                                        {f.before}
                                      </span>
                                      <span className="font-bold">{f.value}</span>
                                    </>
                                  ) : (
                                    <span className="font-semibold">{f.value}</span>
                                  )}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {prop.isDestructive && isPending && (
                          <div className="flex items-start gap-1.5 text-[11px] text-rose-600 dark:text-rose-300">
                            <ExclamationTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>Esta eliminación es permanente. Confirma solo si estás seguro.</span>
                          </div>
                        )}

                        {isPending ? (
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              disabled={Boolean(confirmingId)}
                              onClick={() => void handleProposalAction(prop, 'cancel')}
                              className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--ink-secondary)] cursor-pointer disabled:opacity-50"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(confirmingId)}
                              onClick={() => void handleProposalAction(prop, 'confirm')}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer disabled:opacity-60 ${
                                prop.isDestructive
                                  ? 'bg-rose-600 hover:bg-rose-500'
                                  : 'bg-indigo-600 hover:bg-indigo-500'
                              }`}
                            >
                              {isBusy && <ArrowRepeat className="w-3 h-3 animate-spin" />}
                              <span>
                                {isBusy
                                  ? 'Ejecutando...'
                                  : prop.isDestructive
                                  ? 'Confirmar eliminación'
                                  : 'Confirmar y guardar'}
                              </span>
                            </button>
                          </div>
                        ) : isConfirmed ? (
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{prop.resultMessage || 'Acción ejecutada en el CRM.'}</span>
                          </div>
                        ) : (
                          <div className="text-[11px] font-medium text-[var(--ink-muted)]">
                            {isExpired
                              ? prop.resultMessage || 'Propuesta expirada.'
                              : prop.resultMessage || (isCancelled ? 'Acción cancelada.' : '')}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-2xl bg-[var(--bg-well)] border border-[var(--border-subtle)] w-fit text-xs text-[var(--ink-muted)]">
            <ArrowRepeat className="w-3.5 h-3.5 animate-spin text-indigo-500 dark:text-[#BFB2EA]" />
            <span>Siwa está consultando el CRM...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      {isAuthenticated && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          className="p-3 border-t border-[var(--border-subtle)] bg-[var(--bg-well)] flex items-end gap-2 shrink-0"
        >
          <textarea
            ref={inputRef}
            rows={2}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend();
              }
            }}
            placeholder="Pregunta a Siwa o pídele crear, editar o eliminar..."
            disabled={sending}
            className="flex-1 resize-none px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-indigo-500/60 focus:outline-none text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]"
          />
          <button
            type="submit"
            disabled={sending || !inputText.trim()}
            title="Enviar a Siwa"
            aria-label="Enviar mensaje"
            className="p-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white cursor-pointer shrink-0 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      )}
    </section>
  );
};
