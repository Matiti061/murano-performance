import { useState } from 'react';
import { Modal } from '../components/Modal';
import { Button } from '../components/ui';
import { GUIDE } from '../data/guide';

export const GUIDE_KEY = 'mv.guide.v1';
export const guideSeen = () => localStorage.getItem(GUIDE_KEY) === '1';
export const markGuideSeen = () => localStorage.setItem(GUIDE_KEY, '1');

/** Guía de planificación del club, por pestañas. */
export function GuideDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [i, setI] = useState(0);
  const g = GUIDE[i];
  const close = () => {
    markGuideSeen();
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={close}
      title="Guía de planificación"
      size="lg"
      footer={
        <Button variant="accent" onClick={close}>
          Cerrar
        </Button>
      }
    >
      <div className="gtabs" role="tablist" aria-label="Secciones de la guía">
        {GUIDE.map((x, k) => (
          <button key={x.id} type="button" role="tab" aria-selected={k === i} onClick={() => setI(k)}>
            {x.t}
          </button>
        ))}
      </div>
      <p className="gi">{g.intro}</p>
      <table className="gt">
        <thead>
          <tr>
            {g.cols.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {g.rows.map((r, ri) => (
            <tr key={ri}>
              {r.map((c, ci) => (
                <td key={ci} data-l={g.cols[ci]}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {g.tips?.length ? (
        <>
          <div className="gh">Consejos</div>
          <ul className="gl">
            {g.tips.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </>
      ) : null}
    </Modal>
  );
}
