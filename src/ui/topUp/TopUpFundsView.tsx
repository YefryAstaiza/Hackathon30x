import { useId, useRef, useState } from 'react';
import { parseHumanAmountToCents } from '../../domain/paymentLink';
import { formatUsdtCents } from '../../domain/receiveAbroad';
import {
  BTC_ADDRESSES,
  type BtcNetworkId,
  convertLocalFiatCentsToUsdtCents,
  defaultCountryFromDisplayCurrency,
  formatLocalFiatCents,
  LOCAL_COUNTRIES,
  LOCAL_COUNTRY_ORDER,
  type LocalCountryId,
  parseBtcToUsdtCents,
  type TopUpFlowId,
  USDT_NETWORKS,
  type UsdtNetworkId,
} from '../../domain/topUpFunds';
import { Icon } from '../Icon';
import type { DisplayCurrencyId } from '../shortcuts/shortcutsData';

interface TopUpFundsViewProps {
  flow: TopUpFlowId;
  displayCurrency: DisplayCurrencyId;
  beloBalanceCents: number;
  onCreditFunds: (creditedUsdtCents: number, sourceLabel: string) => void;
  onGoHome: () => void;
}

export const TOPUP_FLOW_TITLES: Record<
  TopUpFlowId,
  { title: string; subtitle: string; icon: 'arrowDownToLine' | 'coins' | 'zap' }
> = {
  pesos: {
    title: 'Recargar moneda local',
    subtitle: 'Elige tu país y recarga sin comisión de ingreso',
    icon: 'arrowDownToLine',
  },
  usdt: {
    title: 'Recargar USDT',
    subtitle: 'Elige tu red y acredita dólares digitales',
    icon: 'coins',
  },
  btc: {
    title: 'Recargar BTC',
    subtitle: 'Lightning instantáneo o red Bitcoin nativa',
    icon: 'zap',
  },
};

export function TopUpFundsView({
  flow,
  displayCurrency,
  beloBalanceCents,
  onCreditFunds,
  onGoHome,
}: TopUpFundsViewProps) {
  if (flow === 'pesos') {
    return (
      <LocalFiatTopUpFlow
        initialCountry={defaultCountryFromDisplayCurrency(displayCurrency)}
        beloBalanceCents={beloBalanceCents}
        onCreditFunds={onCreditFunds}
        onGoHome={onGoHome}
      />
    );
  }
  if (flow === 'usdt') {
    return (
      <UsdtTopUpFlow
        beloBalanceCents={beloBalanceCents}
        onCreditFunds={onCreditFunds}
        onGoHome={onGoHome}
      />
    );
  }
  return (
    <BtcTopUpFlow
      beloBalanceCents={beloBalanceCents}
      onCreditFunds={onCreditFunds}
      onGoHome={onGoHome}
    />
  );
}

interface TopUpReceipt {
  refCode: string;
  originSummary: string;
  sentDisplay: string;
  creditedUsdtCents: number;
  newBalanceCents: number;
}

function TopUpSuccessCard({
  receipt,
  onGoHome,
  onAnother,
}: {
  receipt: TopUpReceipt;
  onGoHome: () => void;
  onAnother: () => void;
}) {
  return (
    <section className="card stack" style={{ gap: 14 }} role="status">
      <div className="row" style={{ gap: 12 }}>
        <span className="checkout-success-badge" aria-hidden="true">
          <Icon name="check" size={24} stroke={2.5} />
        </span>
        <div>
          <h2 style={{ margin: 0, fontSize: 17 }}>¡Recarga acreditada al instante!</h2>
          <span className="tiny muted">Comprobante {receipt.refCode}</span>
        </div>
      </div>

      <dl className="fields-grid">
        <div>
          <dt>Ingresaste</dt>
          <dd>{receipt.sentDisplay}</dd>
        </div>
        <div>
          <dt>Sumado a tus fondos</dt>
          <dd style={{ color: '#0b7a55' }}>+ {formatUsdtCents(receipt.creditedUsdtCents)}</dd>
        </div>
        <div>
          <dt>Vía utilizada</dt>
          <dd>{receipt.originSummary}</dd>
        </div>
        <div>
          <dt>Nuevo saldo en belo</dt>
          <dd style={{ color: '#6c2bd9' }}>{formatUsdtCents(receipt.newBalanceCents)}</dd>
        </div>
      </dl>

      <button type="button" className="btn btn-primary" onClick={onGoHome}>
        Ver mi nuevo saldo en Inicio
      </button>

      <button
        type="button"
        className="btn btn-ghost"
        style={{ padding: '12px 16px', fontSize: 14 }}
        onClick={onAnother}
      >
        Hacer otra recarga
      </button>
    </section>
  );
}

function LocalFiatTopUpFlow({
  initialCountry,
  beloBalanceCents,
  onCreditFunds,
  onGoHome,
}: {
  initialCountry: LocalCountryId;
  beloBalanceCents: number;
  onCreditFunds: (creditedUsdtCents: number, sourceLabel: string) => void;
  onGoHome: () => void;
}) {
  const formId = useId();
  const amountRef = useRef<HTMLInputElement>(null);

  const [countryId, setCountryId] = useState<LocalCountryId>(initialCountry);
  const cfg = LOCAL_COUNTRIES[countryId];

  const [methodId, setMethodId] = useState<string>(cfg.methods[0].id);
  const activeMethod = cfg.methods.find((m) => m.id === methodId) ?? cfg.methods[0];

  const [bank, setBank] = useState<string>(activeMethod.banks?.[0] ?? '');
  const [amountInput, setAmountInput] = useState<string>(cfg.defaultPreset);
  const [copiedKey, setCopiedKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<TopUpReceipt | null>(null);

  function selectCountry(nextCountry: LocalCountryId) {
    const nextCfg = LOCAL_COUNTRIES[nextCountry];
    const firstMethod = nextCfg.methods[0];
    setCountryId(nextCountry);
    setMethodId(firstMethod.id);
    setBank(firstMethod.banks?.[0] ?? '');
    setAmountInput(nextCfg.defaultPreset);
    setCopiedKey(false);
    setError(null);
  }

  function selectMethod(nextMethodId: string) {
    const m = cfg.methods.find((x) => x.id === nextMethodId) ?? cfg.methods[0];
    setMethodId(m.id);
    setBank(m.banks?.[0] ?? '');
    setCopiedKey(false);
  }

  const localCents = parseHumanAmountToCents(amountInput) ?? 0;
  const creditedUsdtCents = convertLocalFiatCentsToUsdtCents(localCents, countryId);

  async function copyMethodCredential(val: string) {
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      // Clipboard ignored in restricted contexts
    }
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  }

  function validate(raw: string): number | null {
    const cents = parseHumanAmountToCents(raw);
    if (cents === null || cents < cfg.minCents) {
      setError(
        `Ingresa un monto desde ${formatLocalFiatCents(cfg.minCents, countryId)}.`,
      );
      return null;
    }
    setError(null);
    return cents;
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const validLocalCents = validate(amountInput);
    if (validLocalCents === null) {
      amountRef.current?.focus();
      return;
    }
    const usdtCents = convertLocalFiatCentsToUsdtCents(validLocalCents, countryId);
    const originSummary = activeMethod.banks
      ? `${activeMethod.label} · ${bank}`
      : activeMethod.label;
    const newBalanceCents = beloBalanceCents + usdtCents;

    onCreditFunds(usdtCents, `Recarga ${cfg.currencyCode}`);
    setReceipt({
      refCode: `${cfg.currencyCode}-${String((validLocalCents % 8999) + 1000)}`,
      originSummary,
      sentDisplay: formatLocalFiatCents(validLocalCents, countryId),
      creditedUsdtCents: usdtCents,
      newBalanceCents,
    });
  }

  if (receipt) {
    return (
      <TopUpSuccessCard
        receipt={receipt}
        onGoHome={onGoHome}
        onAnother={() => setReceipt(null)}
      />
    );
  }

  return (
    <form
      aria-labelledby={`${formId}-title`}
      action="#recargar-local"
      method="POST"
      className="stack"
      style={{ gap: 12 }}
      onSubmit={handleSubmit}
      noValidate
    >
      <span id={`${formId}-title`} className="visually-hidden">
        Recargar moneda local a tu cuenta
      </span>

      <div className="field">
        <label htmlFor={`${formId}-country`}>1. País y moneda a recargar</label>
        <select
          id={`${formId}-country`}
          name="local_country"
          className="input"
          value={countryId}
          onChange={(e) => selectCountry(e.target.value as LocalCountryId)}
        >
          {LOCAL_COUNTRY_ORDER.map((cid) => (
            <option key={cid} value={cid}>
              {LOCAL_COUNTRIES[cid].countryLabel}
            </option>
          ))}
        </select>
      </div>

      {cfg.methods.length > 1 && (
        <fieldset className="provider-fieldset">
          <legend className="provider-legend">¿Cómo quieres ingresar los fondos?</legend>
          <div className="person-type-row">
            {cfg.methods.map((m) => {
              const radioId = `${formId}-${m.id}`;
              return (
                <div
                  key={m.id}
                  className={`person-type-pill ${activeMethod.id === m.id ? 'selected' : ''}`}
                >
                  <input
                    id={radioId}
                    type="radio"
                    name="local_method"
                    value={m.id}
                    checked={activeMethod.id === m.id}
                    onChange={() => selectMethod(m.id)}
                  />
                  <label htmlFor={radioId}>{m.label}</label>
                </div>
              );
            })}
          </div>
        </fieldset>
      )}

      {activeMethod.banks && activeMethod.banks.length > 0 && (
        <div className="field">
          <label htmlFor={`${formId}-bank`}>Tu banco o billetera en {cfg.countryLabel.split(' — ')[0]}</label>
          <select
            id={`${formId}-bank`}
            name="local_bank"
            className="input"
            value={bank}
            onChange={(e) => setBank(e.target.value)}
          >
            {activeMethod.banks.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      )}

      {activeMethod.copyValue && (
        <div className="credentials-card">
          <div className="credential-row">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="tiny muted">
                {activeMethod.copyLabel} ({activeMethod.label})
              </div>
              <div className="credential-value mono">{activeMethod.copyValue}</div>
            </div>
            <button
              type="button"
              className="credential-copy-btn"
              onClick={() => copyMethodCredential(activeMethod.copyValue!)}
            >
              <Icon name={copiedKey ? 'check' : 'copy'} size={15} stroke={2} />
              <span>{copiedKey ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
        </div>
      )}

      <div className="field">
        <label htmlFor={`${formId}-amount`}>2. Monto a recargar ({cfg.currencyCode}) *</label>
        <input
          ref={amountRef}
          id={`${formId}-amount`}
          name="local_amount"
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          className="input"
          value={amountInput}
          placeholder={`Ej. ${cfg.defaultPreset}`}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${formId}-err` : undefined}
          onChange={(e) => {
            setAmountInput(e.target.value);
            if (error) setError(null);
          }}
          onBlur={(e) => {
            if (e.target.value.trim()) validate(e.target.value);
          }}
          required
        />
        <div className="chips" style={{ marginTop: 4 }}>
          {cfg.presets.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`chip ${amountInput === preset ? 'on' : ''}`}
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={() => {
                setAmountInput(preset);
                setError(null);
              }}
            >
              {cfg.symbol} {preset}
            </button>
          ))}
        </div>
        {error && (
          <span id={`${formId}-err`} className="field-error" role="alert">
            {error}
          </span>
        )}
      </div>

      <div className="checkout-locked-total" aria-live="polite">
        <div className="row between small">
          <span className="muted">Comisión de recarga</span>
          <strong style={{ color: '#0b7a55' }}>0% (Sin comisión)</strong>
        </div>
        <div className="checkout-summary-row" style={{ marginTop: 4 }}>
          <span className="small" style={{ fontWeight: 600 }}>
            Se sumará a tus fondos
          </span>
          <strong style={{ fontSize: 18, color: '#6c2bd9' }}>
            {localCents > 0 ? `+ ${formatUsdtCents(creditedUsdtCents)}` : '0,00 USD₮'}
          </strong>
        </div>
      </div>

      <button type="submit" className="btn btn-primary">
        Recargar {localCents > 0 ? formatLocalFiatCents(localCents, countryId) : cfg.currencyCode} ahora
      </button>
    </form>
  );
}

const USDT_PRESETS = ['50', '100', '250'];

function UsdtTopUpFlow({
  beloBalanceCents,
  onCreditFunds,
  onGoHome,
}: {
  beloBalanceCents: number;
  onCreditFunds: (creditedUsdtCents: number, sourceLabel: string) => void;
  onGoHome: () => void;
}) {
  const formId = useId();
  const amountRef = useRef<HTMLInputElement>(null);
  const [network, setNetwork] = useState<UsdtNetworkId>('polygon');
  const [amountInput, setAmountInput] = useState<string>('100');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<TopUpReceipt | null>(null);

  const netInfo = USDT_NETWORKS[network];
  const usdtCents = parseHumanAmountToCents(amountInput) ?? 0;

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(netInfo.address);
    } catch {
      // Clipboard ignored in restricted contexts
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function validate(raw: string): number | null {
    const cents = parseHumanAmountToCents(raw);
    if (cents === null) {
      setError('Ingresa una cantidad válida de USDT mayor a 0.');
      return null;
    }
    setError(null);
    return cents;
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const validCents = validate(amountInput);
    if (validCents === null) {
      amountRef.current?.focus();
      return;
    }
    const newBalanceCents = beloBalanceCents + validCents;
    onCreditFunds(validCents, `Depósito USDT (${netInfo.label})`);
    setReceipt({
      refCode: `USDT-${String((validCents % 8999) + 1000)}`,
      originSummary: `Red ${netInfo.label}`,
      sentDisplay: formatUsdtCents(validCents),
      creditedUsdtCents: validCents,
      newBalanceCents,
    });
  }

  if (receipt) {
    return (
      <TopUpSuccessCard
        receipt={receipt}
        onGoHome={onGoHome}
        onAnother={() => setReceipt(null)}
      />
    );
  }

  return (
    <form
      aria-labelledby={`${formId}-title`}
      action="#recargar-usdt"
      method="POST"
      className="stack"
      style={{ gap: 12 }}
      onSubmit={handleSubmit}
      noValidate
    >
      <span id={`${formId}-title`} className="visually-hidden">
        Recargar USDT por red blockchain
      </span>

      <div className="field">
        <label htmlFor={`${formId}-net`}>1. Selecciona la red de envío</label>
        <select
          id={`${formId}-net`}
          name="usdt_network"
          className="input"
          value={network}
          onChange={(e) => {
            setNetwork(e.target.value as UsdtNetworkId);
            setCopied(false);
          }}
        >
          {(Object.keys(USDT_NETWORKS) as UsdtNetworkId[]).map((key) => (
            <option key={key} value={key}>
              {USDT_NETWORKS[key].label} · {USDT_NETWORKS[key].eta}
            </option>
          ))}
        </select>
      </div>

      <div className="credentials-card">
        <div className="credential-row">
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="tiny muted">Tu dirección USDT en {netInfo.label}</div>
            <div className="credential-value mono">{netInfo.address}</div>
          </div>
          <button type="button" className="credential-copy-btn" onClick={copyAddress}>
            <Icon name={copied ? 'check' : 'copy'} size={15} stroke={2} />
            <span>{copied ? 'Copiada' : 'Copiar'}</span>
          </button>
        </div>
      </div>

      <div className="notice notice-violet" style={{ padding: '9px 12px' }}>
        <Icon name="shieldCheck" size={18} stroke={2} />
        <span>
          Verifica enviar únicamente <strong>USDT</strong> a través de la red <strong>{netInfo.label}</strong>.
        </span>
      </div>

      <div className="field">
        <label htmlFor={`${formId}-usdt`}>2. Monto a depositar (USDT) *</label>
        <input
          ref={amountRef}
          id={`${formId}-usdt`}
          name="usdt_amount"
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          className="input"
          value={amountInput}
          placeholder="Ej. 100"
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${formId}-err` : undefined}
          onChange={(e) => {
            setAmountInput(e.target.value);
            if (error) setError(null);
          }}
          onBlur={(e) => {
            if (e.target.value.trim()) validate(e.target.value);
          }}
          required
        />
        <div className="chips" style={{ marginTop: 4 }}>
          {USDT_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`chip ${amountInput === preset ? 'on' : ''}`}
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={() => {
                setAmountInput(preset);
                setError(null);
              }}
            >
              {preset} USD₮
            </button>
          ))}
        </div>
        {error && (
          <span id={`${formId}-err`} className="field-error" role="alert">
            {error}
          </span>
        )}
      </div>

      <button type="submit" className="btn btn-primary">
        Acreditar {usdtCents > 0 ? formatUsdtCents(usdtCents) : 'USDT'} en mi cuenta
      </button>
    </form>
  );
}

const BTC_PRESETS = [
  { value: '0,001', label: '0,001 BTC (~95 USD)' },
  { value: '0,0025', label: '0,0025 BTC (~237 USD)' },
  { value: '0,005', label: '0,005 BTC (~475 USD)' },
];

function BtcTopUpFlow({
  beloBalanceCents,
  onCreditFunds,
  onGoHome,
}: {
  beloBalanceCents: number;
  onCreditFunds: (creditedUsdtCents: number, sourceLabel: string) => void;
  onGoHome: () => void;
}) {
  const formId = useId();
  const amountRef = useRef<HTMLInputElement>(null);
  const [btcNet, setBtcNet] = useState<BtcNetworkId>('lightning');
  const [btcInput, setBtcInput] = useState<string>('0,001');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<TopUpReceipt | null>(null);

  const addrInfo = BTC_ADDRESSES[btcNet];
  const parsed = parseBtcToUsdtCents(btcInput);

  async function copyInvoice() {
    try {
      await navigator.clipboard.writeText(addrInfo.address);
    } catch {
      // Clipboard ignored in restricted contexts
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const res = parseBtcToUsdtCents(btcInput);
    if (!res) {
      setError('Ingresa una fracción válida de BTC mayor a 0 (ej. 0,001).');
      amountRef.current?.focus();
      return;
    }
    const newBalanceCents = beloBalanceCents + res.usdtCents;
    onCreditFunds(res.usdtCents, `Recarga BTC (${addrInfo.label})`);
    setReceipt({
      refCode: `BTC-${String((res.usdtCents % 8999) + 1000)}`,
      originSummary: addrInfo.label,
      sentDisplay: `${res.btcFormatted} BTC`,
      creditedUsdtCents: res.usdtCents,
      newBalanceCents,
    });
  }

  if (receipt) {
    return (
      <TopUpSuccessCard
        receipt={receipt}
        onGoHome={onGoHome}
        onAnother={() => setReceipt(null)}
      />
    );
  }

  return (
    <form
      aria-labelledby={`${formId}-title`}
      action="#recargar-btc"
      method="POST"
      className="stack"
      style={{ gap: 12 }}
      onSubmit={handleSubmit}
      noValidate
    >
      <span id={`${formId}-title`} className="visually-hidden">
        Recargar Bitcoin a tu cuenta
      </span>

      <fieldset className="provider-fieldset">
        <legend className="provider-legend">1. Elige la red de Bitcoin</legend>
        <div className="person-type-row">
          {(
            [
              { id: 'lightning', label: 'Lightning (Rápida)' },
              { id: 'onchain', label: 'Red Bitcoin' },
            ] as const
          ).map((net) => {
            const radioId = `${formId}-${net.id}`;
            return (
              <div
                key={net.id}
                className={`person-type-pill ${btcNet === net.id ? 'selected' : ''}`}
              >
                <input
                  id={radioId}
                  type="radio"
                  name="btc_network"
                  value={net.id}
                  checked={btcNet === net.id}
                  onChange={() => {
                    setBtcNet(net.id);
                    setCopied(false);
                  }}
                />
                <label htmlFor={radioId}>{net.label}</label>
              </div>
            );
          })}
        </div>
      </fieldset>

      <div className="credentials-card">
        <div className="credential-row">
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="tiny muted">
              {btcNet === 'lightning' ? 'Factura Lightning generada' : 'Tu dirección Bitcoin nativa'} · {addrInfo.eta}
            </div>
            <div className="credential-value mono">{addrInfo.address}</div>
          </div>
          <button type="button" className="credential-copy-btn" onClick={copyInvoice}>
            <Icon name={copied ? 'check' : 'copy'} size={15} stroke={2} />
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>
        </div>
      </div>

      <div className="field">
        <label htmlFor={`${formId}-btc`}>2. Cantidad en BTC *</label>
        <input
          ref={amountRef}
          id={`${formId}-btc`}
          name="btc_amount"
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          className="input"
          value={btcInput}
          placeholder="Ej. 0,001"
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${formId}-err` : undefined}
          onChange={(e) => {
            setBtcInput(e.target.value);
            if (error) setError(null);
          }}
          required
        />
        <div className="chips" style={{ marginTop: 4 }}>
          {BTC_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              className={`chip ${btcInput === preset.value ? 'on' : ''}`}
              style={{ padding: '5px 10px', fontSize: 11.5 }}
              onClick={() => {
                setBtcInput(preset.value);
                setError(null);
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
        {error && (
          <span id={`${formId}-err`} className="field-error" role="alert">
            {error}
          </span>
        )}
      </div>

      <div className="checkout-locked-total" aria-live="polite">
        <div className="row between small">
          <span className="muted">Equivalente estimado en tu saldo</span>
          <strong style={{ fontSize: 17, color: '#6c2bd9' }}>
            {parsed ? `+ ${formatUsdtCents(parsed.usdtCents)}` : '0,00 USD₮'}
          </strong>
        </div>
      </div>

      <button type="submit" className="btn btn-primary">
        Acreditar {parsed ? `${parsed.btcFormatted} BTC` : 'BTC'} en mi cuenta
      </button>
    </form>
  );
}
