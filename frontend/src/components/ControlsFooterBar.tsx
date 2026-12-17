export function ControlsFooterBar() {
  return (
    <footer className="controls-footer" aria-label="Oyun kontrolleri özeti">
      <div className="control-group">
        <span className="control-keys">
          <kbd className="kbd">W</kbd>
          <kbd className="kbd">A</kbd>
          <kbd className="kbd">S</kbd>
          <kbd className="kbd">D</kbd>
          <span className="control-sep">/</span>
          <kbd className="kbd">↑</kbd>
          <kbd className="kbd">↓</kbd>
          <kbd className="kbd">←</kbd>
          <kbd className="kbd">→</kbd>
        </span>
        <span>Hareket</span>
      </div>

      <div className="control-group">
        <span className="control-keys">
          <kbd className="kbd">Space</kbd>
          <span className="control-sep">/</span>
          <kbd className="kbd">Sol Tık</kbd>
        </span>
        <span>Vuruş (Basılı Tut)</span>
      </div>

      <div className="control-group">
        <span className="control-keys">
          <kbd className="kbd">Shift</kbd>
          <span className="control-sep">/</span>
          <kbd className="kbd">B</kbd>
          <span className="control-sep">/</span>
          <kbd className="kbd">Sağ Tık</kbd>
        </span>
        <span>Atılma (3 şarj · 5 sn)</span>
      </div>

      <div className="control-group">
        <span className="control-keys">
          <kbd className="kbd">Orta Tık</kbd>
        </span>
        <span>Atılma + Vuruş</span>
      </div>
    </footer>
  );
}
