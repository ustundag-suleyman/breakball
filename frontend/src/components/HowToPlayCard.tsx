import { PHYSICS } from '@breakball/shared';

const DASH_RECHARGE_SEC = Math.round(PHYSICS.dashRechargeMs / 1000);

export function HowToPlayCard() {
  return (
    <section className="panel how-to-play-panel" aria-label="Nasıl oynanır ve oyun kontrolleri">
      <div className="panel-header how-to-play-header">
        <h2 className="panel-title">Nasıl Oynanır</h2>
        <span className="how-to-play-subtitle">Kontroller ve kısayollar</span>
      </div>

      <div className="how-to-play-body">
        <div className="how-to-play-grid">
          <div className="how-to-play-item">
            <div className="how-to-play-item-head">
              <span className="how-to-play-label">Hareket</span>
            </div>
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
          </div>

          <div className="how-to-play-item">
            <div className="how-to-play-item-head">
              <span className="how-to-play-label">Vuruş (Basılı Tut)</span>
              <span className="how-to-play-note">Topa temas anında şut</span>
            </div>
            <span className="control-keys">
              <kbd className="kbd">Space</kbd>
              <span className="control-sep">/</span>
              <kbd className="kbd">Sol Tık</kbd>
            </span>
          </div>

          <div className="how-to-play-item">
            <div className="how-to-play-item-head">
              <span className="how-to-play-label">
                Atılma ({PHYSICS.dashMaxCharges} şarj · {DASH_RECHARGE_SEC} sn)
              </span>
            </div>
            <span className="control-keys">
              <kbd className="kbd">Shift</kbd>
              <span className="control-sep">/</span>
              <kbd className="kbd">B</kbd>
              <span className="control-sep">/</span>
              <kbd className="kbd">Sağ Tık</kbd>
            </span>
          </div>

          <div className="how-to-play-item">
            <div className="how-to-play-item-head">
              <span className="how-to-play-label">Atılma + Vuruş</span>
            </div>
            <span className="control-keys">
              <kbd className="kbd">Orta Tık</kbd>
            </span>
          </div>

          <div className="how-to-play-item how-to-play-item-wide">
            <div className="how-to-play-item-head">
              <span className="how-to-play-label">Emoji</span>
            </div>
            <span className="how-to-play-emotes">
              <span className="how-to-play-emote-chip">
                <kbd className="kbd">1</kbd>
                <span>Gül</span>
              </span>
              <span className="control-sep">·</span>
              <span className="how-to-play-emote-chip">
                <kbd className="kbd">2</kbd>
                <span>Kız</span>
              </span>
              <span className="control-sep">·</span>
              <span className="how-to-play-emote-chip">
                <kbd className="kbd">3</kbd>
                <span>Şaşır</span>
              </span>
            </span>
          </div>
        </div>

        <div className="how-to-play-shortcuts" aria-label="Maç içi kısayollar">
          <span className="how-to-play-shortcut">
            <kbd className="kbd">Enter</kbd>
            <span className="control-sep">/</span>
            <kbd className="kbd">T</kbd>
            <span>Sohbet</span>
          </span>
          <span className="how-to-play-shortcut">
            <kbd className="kbd">F</kbd>
            <span>Tam Ekran</span>
          </span>
          <span className="how-to-play-shortcut">
            <kbd className="kbd">M</kbd>
            <span>Ses</span>
          </span>
          <span className="how-to-play-shortcut">
            <kbd className="kbd">Esc</kbd>
            <span>Menü</span>
          </span>
        </div>
      </div>
    </section>
  );
}
