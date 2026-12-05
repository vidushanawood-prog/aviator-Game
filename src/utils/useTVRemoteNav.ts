import { useEffect } from 'react';

interface TVRemoteNavOptions {
  /** Whether a modal/overlay (Detail or Watch Player) is currently active */
  isModalOpen: boolean;
  /** Callback invoked when Escape, Backspace (outside text input), or TV Back button is pressed */
  onBack?: () => void;
}

function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function getFocusableElements(isModalOpen: boolean): HTMLElement[] {
  const scopeSelector = isModalOpen
    ? '[data-tv-scope="modal"] [data-tv-focusable="true"]'
    : '[data-tv-scope="catalog"] [data-tv-focusable="true"]';

  const nodes = Array.from(document.querySelectorAll<HTMLElement>(scopeSelector));
  return nodes.filter((el) => !el.hasAttribute('disabled') && isElementVisible(el));
}

export function focusElementSmoothly(el: HTMLElement | null) {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest',
    inline: 'center',
  });
}

/**
 * Spatial 2D Google TV D-Pad & Keyboard Navigation Hook.
 * Enables ArrowUp / ArrowDown / ArrowLeft / ArrowRight across horizontal carousels,
 * hero actions, server tabs, and modals, plus Escape / Backspace to return to movies.
 */
export function useTVRemoteNav({ isModalOpen, onBack }: TVRemoteNavOptions) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      const isTextInput =
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.isContentEditable);

      // Handle Escape / Backspace / Google TV Back button
      if (
        e.key === 'Escape' ||
        e.key === 'BrowserBack' ||
        e.key === 'GoBack' ||
        (e.key === 'Backspace' && !isTextInput)
      ) {
        if (onBack && isModalOpen) {
          e.preventDefault();
          e.stopPropagation();
          onBack();
          return;
        }
        if (e.key === 'Escape' && isTextInput && active) {
          active.blur();
          return;
        }
      }

      // Handle Enter / Space on non-button focusable cards (e.g., div[role="button"])
      if ((e.key === 'Enter' || e.key === ' ') && active && !isTextInput) {
        if (
          active.getAttribute('data-tv-focusable') === 'true' &&
          active.tagName !== 'BUTTON' &&
          active.tagName !== 'A' &&
          active.tagName !== 'SELECT'
        ) {
          e.preventDefault();
          active.click();
          return;
        }
      }

      const directionKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
      if (!directionKeys.includes(e.key)) return;

      // Inside a text input, allow Left/Right cursor motion unless empty
      if (isTextInput && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        const inputEl = active as HTMLInputElement;
        const valLen = inputEl.value?.length || 0;
        if (valLen > 0) {
          return;
        }
      }

      const candidates = getFocusableElements(isModalOpen);
      if (candidates.length === 0) return;

      // If current focus is not inside active candidates, focus the primary/first element
      if (!active || !candidates.includes(active)) {
        e.preventDefault();
        const defaultTarget =
          candidates.find((el) => el.getAttribute('data-tv-autofocus') === 'true') ||
          candidates[0];
        focusElementSmoothly(defaultTarget);
        return;
      }

      const currentRect = active.getBoundingClientRect();
      const curCenterX = currentRect.left + currentRect.width / 2;
      const curCenterY = currentRect.top + currentRect.height / 2;
      const currentRowGroup = active.getAttribute('data-tv-row');

      let bestCandidate: HTMLElement | null = null;
      let bestScore = Number.POSITIVE_INFINITY;

      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const isRight = e.key === 'ArrowRight';

        // Step 1: Prefer elements in the exact same logical row or visual horizontal band
        for (const candidate of candidates) {
          if (candidate === active) continue;
          const rect = candidate.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;

          const dx = cx - curCenterX;
          const dy = Math.abs(cy - curCenterY);

          if (isRight && dx <= 4) continue;
          if (!isRight && dx >= -4) continue;

          const candidateRowGroup = candidate.getAttribute('data-tv-row');
          const sameLogicalRow =
            currentRowGroup && candidateRowGroup && currentRowGroup === candidateRowGroup;
          const sameVisualBand = dy <= Math.max(currentRect.height, rect.height) * 0.85;

          if (!sameLogicalRow && !sameVisualBand) continue;

          const score = Math.abs(dx) + dy * 3.5;
          if (score < bestScore) {
            bestScore = score;
            bestCandidate = candidate;
          }
        }
      } else {
        // ArrowUp or ArrowDown
        const isDown = e.key === 'ArrowDown';

        // Collect all candidates in the target vertical direction
        const directionalCandidates: Array<{
          el: HTMLElement;
          dx: number;
          dy: number;
          rowGroup: string | null;
        }> = [];

        for (const candidate of candidates) {
          if (candidate === active) continue;
          const rect = candidate.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;

          const dy = cy - curCenterY;
          const dx = Math.abs(cx - curCenterX);
          const candidateRowGroup = candidate.getAttribute('data-tv-row');

          // Skip items in the exact same horizontal carousel row when moving Up/Down
          if (
            currentRowGroup &&
            candidateRowGroup &&
            currentRowGroup === candidateRowGroup &&
            Math.abs(dy) < currentRect.height * 0.85
          ) {
            continue;
          }

          if (isDown && dy <= 14) continue;
          if (!isDown && dy >= -14) continue;

          directionalCandidates.push({
            el: candidate,
            dx,
            dy: Math.abs(dy),
            rowGroup: candidateRowGroup,
          });
        }

        if (directionalCandidates.length > 0) {
          // Find minimum vertical distance first so we don't skip an entire row
          const minDy = Math.min(...directionalCandidates.map((c) => c.dy));
          for (const item of directionalCandidates) {
            // Heavily weight proximity to the nearest vertical row band
            const rowBandPenalty = Math.max(0, item.dy - minDy) * 4.0;
            const score = minDy + rowBandPenalty + item.dx * 0.45;
            if (score < bestScore) {
              bestScore = score;
              bestCandidate = item.el;
            }
          }
        }
      }

      if (bestCandidate) {
        e.preventDefault();
        focusElementSmoothly(bestCandidate);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [isModalOpen, onBack]);
}
