import { useEffect, RefObject } from 'react';

/**
 * Ensures the barcode input is always focused for continuous USB / Bluetooth scanner operation
 * Automatically pauses re-focus if user is currently interacting with an input/select/textarea/modal.
 */
export function useScannerFocus(
  inputRef: RefObject<HTMLInputElement | null>,
  isModalOpen: boolean = false
) {
  useEffect(() => {
    if (isModalOpen) return;

    const focusInput = () => {
      // If user is typing in another input element, don't hijack focus
      const activeElement = document.activeElement;
      const isTypingElsewhere =
        activeElement &&
        (activeElement.tagName === 'INPUT' ||
          activeElement.tagName === 'TEXTAREA' ||
          activeElement.tagName === 'SELECT') &&
        activeElement !== inputRef.current;

      if (!isTypingElsewhere && inputRef.current) {
        inputRef.current.focus();
      }
    };

    // Initial focus
    focusInput();

    // Re-focus on window click or blur
    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      // If click was inside a modal or interactive element, ignore
      if (target.closest('[role="dialog"]') || target.closest('button') || target.closest('input')) {
        return;
      }
      focusInput();
    };

    window.addEventListener('click', handleDocumentClick);

    return () => {
      window.removeEventListener('click', handleDocumentClick);
    };
  }, [inputRef, isModalOpen]);
}
