import React, { useState } from 'react';
import { BRANCHES, BRANCH_ORDER, ITEMS_BY_ID } from './itemsData';
import { getItemIconUrl } from './iconGenerator';
import { SFX } from './soundEngine';

export default function TreeAtlasModal({
  unlockedBranches,
  discoveredIds,
  initialBranch = 0,
  onClose,
}) {
  const [branchIdx, setBranchIdx] = useState(initialBranch);
  const [selectedId, setSelectedId] = useState(`b${initialBranch}_t1`);

  const branch = BRANCHES[branchIdx] || BRANCHES[0];
  const isUnlocked = unlockedBranches.includes(branchIdx);
  const selItem = ITEMS_BY_ID[selectedId] || ITEMS_BY_ID[branch.trunkIds[0]];

  const renderMiniCard = (itemId) => {
    const it = ITEMS_BY_ID[itemId];
    if (!it) return null;
    const seen = discoveredIds.includes(itemId);
    const active = selectedId === itemId;
    return (
      <button
        key={itemId}
        type="button"
        onClick={() => {
          SFX.click();
          setSelectedId(itemId);
        }}
        className={`atlas-node ${active ? 'active' : ''} ${it.isGod ? 'god' : ''} ${
          it.isFork ? 'fork' : ''
        } ${seen ? 'seen' : ''}`}
      >
        <img src={getItemIconUrl(it, 0)} alt={it.name} className="atlas-node-img" />
        <div className="atlas-node-meta">
          <span className="atlas-node-tier">{it.tierLabel}</span>
          <span className="atlas-node-name">{it.name}</span>
        </div>
      </button>
    );
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="atlas-modal" onClick={(e) => e.stopPropagation()}>
        <div className="atlas-header">
          <div>
            <div className="atlas-title">
              📖 КНИГА ЭВОЛЮЦИИ — {discoveredIds.length} / 168 ОТКРЫТО
            </div>
            <div className="atlas-sub">
              Нажми на любой предмет, чтобы посмотреть статы и авто-скилл!
            </div>
          </div>
          <button type="button" className="btn-close-x" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* 6 Branch Switcher Tabs (ordered with Gold #2 right at the start!) */}
        <div className="atlas-tabs">
          {BRANCH_ORDER.map((bId) => {
            const b = BRANCHES[bId];
            const open = unlockedBranches.includes(b.index);
            return (
              <button
                key={b.index}
                type="button"
                className={`atlas-tab ${branchIdx === b.index ? 'active' : ''} ${
                  !open ? 'locked-tab' : ''
                }`}
                onClick={() => {
                  SFX.click();
                  setBranchIdx(b.index);
                  setSelectedId(b.trunkIds[0]);
                }}
              >
                <span>{b.emoji}</span>
                <span>{b.shortName}</span>
                {!open && <span className="tab-wave-badge">В.{b.unlockWave}</span>}
              </button>
            );
          })}
        </div>

        {/* Selected Item Inspector */}
        {selItem && (
          <div className="atlas-inspector">
            <img src={getItemIconUrl(selItem, 0)} alt={selItem.name} className="inspector-icon" />
            <div className="inspector-body">
              <div className="inspector-top">
                <span className="inspector-tier">{selItem.tierLabel}</span>
                <span className="inspector-name">{selItem.name}</span>
                {!isUnlocked && (
                  <span className="inspector-lock">
                    🔒 Падает с Босса {branch.unlockWave}-й волны
                  </span>
                )}
              </div>
              <div className="inspector-st1">{selItem.st1}</div>
              <div className="inspector-st2">
                {selItem.st2}
                {selItem.skill
                  ? ` • Авто-скилл: «${selItem.skill.label}» (КД ${selItem.skill.cd}с)`
                  : ''}
              </div>
            </div>
          </div>
        )}

        {/* Horizontal Scrollable Full 28-Item Branch Diagram (T1 -> T9) */}
        <div className="atlas-scroll-area">
          <div className="atlas-tree-grid">
            {/* Trunk T1..T4 */}
            <div className="atlas-trunk-block">
              <div className="atlas-sec-lbl">СТВОЛ (ТИР 1 → ТИР 4 ★)</div>
              <div className="atlas-trunk-row">
                {branch.trunkIds.map((id, i) => (
                  <React.Fragment key={id}>
                    {renderMiniCard(id)}
                    {i < 3 && <span className="atlas-arrow">→</span>}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="atlas-fork-divider">⚡ РАЗВИЛКА №1 → 3 ШКОЛЫ → 6 БОЖЕСТВЕННЫХ РЕЛИКТОВ</div>

            {/* 3 Mid Schools -> 6 Late God Paths */}
            <div className="atlas-schools-col">
              {[0, 1, 2].map((mIdx) => (
                <div key={mIdx} className="atlas-school-group">
                  <div className="atlas-mid-pair">
                    {renderMiniCard(branch.midIds[mIdx][0])}
                    <span className="atlas-arrow">→</span>
                    {renderMiniCard(branch.midIds[mIdx][1])}
                  </div>
                  <div className="atlas-fork-arrow">⇉</div>
                  <div className="atlas-late-pair">
                    {[mIdx * 2, mIdx * 2 + 1].map((rIdx) => (
                      <div key={rIdx} className="atlas-late-row">
                        {renderMiniCard(branch.lateIds[rIdx][0])}
                        <span className="atlas-arrow">→</span>
                        {renderMiniCard(branch.lateIds[rIdx][1])}
                        <span className="atlas-arrow gold">→</span>
                        {renderMiniCard(branch.lateIds[rIdx][2])}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
