import { useState } from 'react';
import { Modal } from '../components/Modal';
import { Button } from '../components/ui';
import { useFeedback } from '../components/feedback';
import { useApp, useTeam } from '../data/store';
import { convertLegacy, isLegacyPlan } from '../data/legacy';
import { parseBackup } from '../data/backup';
import { inUse } from '../data/club';
import type { PlanDoc } from '../data/types';
import { navigate } from '../lib/router';
import { uid } from '../lib/util';

/**
 * Importar una planificación: pegando el texto exportado (desde esta app o
 * desde la app anterior de Murano) o eligiendo el archivo que lo contiene.
 */
export function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { category, save } = useTeam();
  const { account } = useApp();
  const { toast } = useFeedback();
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  const run = (raw: string) => {
    setErr('');
    let v: unknown;
    try {
      v = JSON.parse(raw);
    } catch {
      return setErr('El texto no es una planificación exportada. Copia el texto completo, desde la primera llave { hasta la última }.');
    }
    if (!category) return setErr('Elige primero una categoría.');
    let doc: PlanDoc | null = null;
    if (isLegacyPlan(v)) doc = convertLegacy(v, category);
    else if (typeof v === 'object' && v && (v as { app?: string }).app === 'murano-plan') {
      try {
        const wrapped = parseBackup(JSON.stringify({ app: 'murano-voley', data: { docs: [(v as { doc: unknown }).doc] } }));
        doc = wrapped.data.docs[0] ?? null;
      } catch {
        doc = null;
      }
    }
    if (!doc) return setErr('No reconocemos este formato. Usa el texto de «Exportar» de una planificación.');
    if (!inUse(doc)) return setErr('Es una planificación anual o semanal, y la app ahora trabaja solo con la mensual y las sesiones.');
    const p: PlanDoc = { ...doc, id: uid(), category, trash: 0, status: 'borrador', comments: [], createdBy: account?.uid };
    save('docs', p);
    toast(`Se importó «${p.name || 'Planificación'}»`, 'success');
    setText('');
    onClose();
    navigate(`p/${p.id}`);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Importar planificación"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="accent" onClick={() => run(text)} disabled={!text.trim()}>
            Importar
          </Button>
        </>
      }
    >
      <p className="hint">
        Pega el texto exportado, o elige el archivo de texto que lo contiene. Funciona con planificaciones de esta app y de la app anterior de Murano. Se
        agrega como una planificación nueva en la categoría <b>{category || '—'}</b> y no pisa las tuyas.
      </p>
      <textarea
        className="textarea"
        style={{ marginTop: 10, minHeight: 160, fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 12 }}
        placeholder="Pega acá"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Texto exportado"
      />
      <p style={{ marginTop: 8 }}>
        <input
          type="file"
          accept=".txt,.json,text/plain,application/json"
          aria-label="Archivo con la planificación"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) run(await f.text());
            e.target.value = '';
          }}
        />
      </p>
      {err && (
        <p className="form-error" role="alert">
          {err}
        </p>
      )}
    </Modal>
  );
}
