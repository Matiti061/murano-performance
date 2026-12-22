import { Component, type ReactNode } from 'react';

/** Si una pantalla falla, muestra un aviso en lugar de dejar la app en blanco. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(error);
  }

  componentDidUpdate(prev: { resetKey?: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mwarn" role="alert" style={{ margin: '16px 0' }}>
        <b>Algo salió mal en esta pantalla.</b>
        <p style={{ margin: '6px 0 10px' }}>Tus datos están guardados. Vuelve al inicio o recarga la página.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-accent btn-md" onClick={() => (window.location.hash = '#/')}>
            Ir al inicio
          </button>
          <button type="button" className="btn btn-secondary btn-md" onClick={() => window.location.reload()}>
            Recargar
          </button>
        </div>
        <small className="muted" style={{ display: 'block', marginTop: 8 }}>
          {this.state.error.message}
        </small>
      </div>
    );
  }
}
