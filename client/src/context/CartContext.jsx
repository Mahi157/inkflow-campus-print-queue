import React, { createContext, useContext, useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { createOrder, fetchLabManuals } from '../utils/api.js';
import { calculatePrice } from '../utils/pricing.js';
import { requestBrowserNotificationPermission } from '../utils/notify.js';

const CartContext = createContext(null);
const CART_STORAGE_KEY = 'inkflow_cart';
export const ACTIVE_TOKENS_KEY = 'inkflow_active_tokens';

export function readActiveTokens() {
  try {
    const raw = localStorage.getItem(ACTIVE_TOKENS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeActiveTokens(tokens) {
  try {
    localStorage.setItem(ACTIVE_TOKENS_KEY, JSON.stringify(tokens));
  } catch {
    // ignore storage errors
  }
}

function readStoredCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const DEFAULT_PRINT_OPTIONS = {
  printType: 'BW',
  sided: 'Single',
  spiralBinding: false,
  copies: 1,
};

export function CartProvider({ children }) {
  const initialStored = useRef(readStoredCart());

  // Print job draft lives in Context so switching between /print and /manuals never loses uploaded files
  const [printFiles, setPrintFiles] = useState([]); // { id, file, isImage, pageCount, detectNote, previewUrl, needsManual }
  const [printOptions, setPrintOptions] = useState(DEFAULT_PRINT_OPTIONS);
  const [printJobAdded, setPrintJobAdded] = useState(false);

  // Selected lab manuals & student details persisted under inkflow_cart
  const [manualCart, setManualCart] = useState(() => initialStored.current?.manualCart || {});
  const [studentName, setStudentName] = useState(() => initialStored.current?.studentName || '');
  const [rollNumber, setRollNumber] = useState(() => initialStored.current?.rollNumber || '');

  useEffect(() => {
    try {
      localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({
          manualCart,
          studentName,
          rollNumber,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [manualCart, studentName, rollNumber]);

  // Cached catalog so /manuals renders smoothly and refreshes after checkout
  const [manuals, setManuals] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [manualsLoading, setManualsLoading] = useState(false);
  const [manualsError, setManualsError] = useState('');

  // Order drawer & submission state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const [toastBanner, setToastBanner] = useState(null);

  const showBanner = useCallback((banner) => {
    setToastBanner({ id: Date.now(), ...banner });
  }, []);

  const dismissBanner = useCallback(() => {
    setToastBanner(null);
  }, []);

  const printFilesRef = useRef([]);
  useEffect(() => {
    printFilesRef.current = printFiles;
  }, [printFiles]);

  useEffect(() => {
    return () => {
      for (const item of printFilesRef.current) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const flashToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? '' : prev));
    }, 2800);
  }, []);

  const loadManuals = useCallback(async (silent = false) => {
    if (!silent) setManualsLoading(true);
    setManualsError('');
    try {
      const data = await fetchLabManuals();
      setManuals(data.manuals || []);
      setSemesters(data.semesters || []);
    } catch (err) {
      setManualsError(err.message || 'Could not load lab manuals.');
    } finally {
      if (!silent) setManualsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadManuals();
  }, [loadManuals]);

  // Keep cart manual prices/stocks in sync when catalog refreshes
  useEffect(() => {
    if (manuals.length === 0) return;
    setManualCart((prev) => {
      const keys = Object.keys(prev);
      if (keys.length === 0) return prev;
      let changed = false;
      const next = { ...prev };
      for (const id of keys) {
        const fresh = manuals.find((m) => m._id === id);
        if (!fresh) continue;
        if (
          next[id].price !== fresh.price ||
          next[id].stock !== fresh.stock ||
          next[id].title !== fresh.title ||
          next[id].quantity > fresh.stock
        ) {
          changed = true;
          const clampedQty = Math.min(next[id].quantity, Math.max(0, fresh.stock));
          if (clampedQty <= 0 || !fresh.isAvailable) {
            delete next[id];
          } else {
            next[id] = {
              ...next[id],
              title: fresh.title,
              subjectCode: fresh.subjectCode,
              semester: fresh.semester,
              price: fresh.price,
              stock: fresh.stock,
              quantity: clampedQty,
            };
          }
        }
      }
      return changed ? next : prev;
    });
  }, [manuals]);

  const setManualQuantity = useCallback((manual, quantity) => {
    const safeQty = Math.max(0, Math.min(manual.stock, Math.floor(Number(quantity) || 0)));
    setManualCart((prev) => {
      if (safeQty === 0) {
        if (!prev[manual._id]) return prev;
        const copy = { ...prev };
        delete copy[manual._id];
        return copy;
      }
      return {
        ...prev,
        [manual._id]: {
          manualId: manual._id,
          title: manual.title,
          subjectCode: manual.subjectCode,
          semester: manual.semester || 'All Semesters',
          price: manual.price,
          stock: manual.stock,
          quantity: safeQty,
        },
      };
    });
  }, []);

  const adjustManualQuantity = useCallback(
    (manual, delta) => {
      setManualCart((prev) => {
        const current = prev[manual._id]?.quantity || 0;
        const nextQty = Math.max(0, Math.min(manual.stock, current + delta));
        if (nextQty === 0) {
          const copy = { ...prev };
          delete copy[manual._id];
          return copy;
        }
        return {
          ...prev,
          [manual._id]: {
            manualId: manual._id,
            title: manual.title,
            subjectCode: manual.subjectCode,
            semester: manual.semester || 'All Semesters',
            price: manual.price,
            stock: manual.stock,
            quantity: nextQty,
          },
        };
      });
    },
    []
  );

  const removeManualFromCart = useCallback((manualId) => {
    setManualCart((prev) => {
      if (!prev[manualId]) return prev;
      const copy = { ...prev };
      delete copy[manualId];
      return copy;
    });
  }, []);

  const commitPrintJob = useCallback(() => {
    if (printFilesRef.current.length === 0) return false;
    setPrintJobAdded(true);
    flashToast('Print job added to Order Cart.');
    return true;
  }, [flashToast]);

  const removePrintFile = useCallback((id) => {
    setPrintFiles((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((i) => i.id !== id);
      if (next.length === 0) {
        setPrintJobAdded(false);
      }
      return next;
    });
  }, []);

  const clearPrintJob = useCallback(() => {
    for (const item of printFilesRef.current) {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    }
    setPrintFiles([]);
    setPrintOptions(DEFAULT_PRINT_OPTIONS);
    setPrintJobAdded(false);
  }, []);

  const clearCart = useCallback(() => {
    clearPrintJob();
    setManualCart({});
  }, [clearPrintJob]);

  const manualItemsList = useMemo(() => Object.values(manualCart), [manualCart]);

  const totalManualCount = useMemo(
    () => manualItemsList.reduce((sum, item) => sum + item.quantity, 0),
    [manualItemsList]
  );

  const totalPrintPages = useMemo(
    () =>
      printFiles.reduce(
        (sum, item) => sum + (Number(item.pageCount) > 0 ? Math.floor(Number(item.pageCount)) : 0),
        0
      ),
    [printFiles]
  );

  const hasActivePrintJob = printJobAdded && printFiles.length > 0;

  // Tray pricing reflects committed print job + selected manuals
  const trayPricing = useMemo(
    () =>
      calculatePrice({
        pageCount: hasActivePrintJob ? totalPrintPages : 0,
        printType: printOptions.printType,
        sided: printOptions.sided,
        spiralBinding: printOptions.spiralBinding,
        copies: printOptions.copies,
        labManuals: manualItemsList,
      }),
    [hasActivePrintJob, totalPrintPages, printOptions, manualItemsList]
  );

  // Draft pricing used on /print page preview
  const draftPrintPricing = useMemo(
    () =>
      calculatePrice({
        pageCount: printFiles.length > 0 ? totalPrintPages : 0,
        printType: printOptions.printType,
        sided: printOptions.sided,
        spiralBinding: printOptions.spiralBinding,
        copies: printOptions.copies,
        labManuals: [],
      }),
    [printFiles.length, totalPrintPages, printOptions]
  );

  const trayItemCount = (hasActivePrintJob ? 1 : 0) + totalManualCount;

  const submitOrder = useCallback(
    async ({ studentName, rollNumber }) => {
      const hasFilesToSubmit = hasActivePrintJob;
      const hasManualsToSubmit = manualItemsList.length > 0;

      if (!hasFilesToSubmit && !hasManualsToSubmit) {
        throw new Error('Add a print job or at least one lab manual before submitting.');
      }

      const formData = new FormData();
      formData.append('studentName', studentName.trim());
      formData.append('rollNumber', rollNumber.trim().toUpperCase());

      if (hasFilesToSubmit) {
        for (const item of printFiles) {
          formData.append('files', item.file);
        }
        formData.append(
          'filePageCounts',
          JSON.stringify(
            printFiles.map((item) =>
              item.isImage ? 1 : Number.parseInt(item.pageCount, 10) || 0
            )
          )
        );
        formData.append('printType', printOptions.printType);
        formData.append('sided', printOptions.sided);
        formData.append('spiralBinding', String(printOptions.spiralBinding));
        formData.append('copies', String(printOptions.copies));
      }

      if (hasManualsToSubmit) {
        formData.append(
          'labManuals',
          JSON.stringify(
            manualItemsList.map(({ manualId, quantity }) => ({ manualId, quantity }))
          )
        );
      }

      try {
        requestBrowserNotificationPermission();
        const result = await createOrder(formData);
        const tokenNum = result?.order?.tokenNumber;
        if (tokenNum) {
          const existing = readActiveTokens();
          if (!existing.includes(tokenNum)) {
            writeActiveTokens([...existing, tokenNum]);
          }
        }
        setLastOrder(result);
        clearCart();
        loadManuals(true);
        return result;
      } catch (err) {
        if (err.data?.requiresManualPageCount && err.data?.failedFileIndex !== undefined) {
          const failedIdx = err.data.failedFileIndex;
          setPrintFiles((prev) =>
            prev.map((item, idx) =>
              idx === failedIdx ? { ...item, needsManual: true } : item
            )
          );
        }
        throw err;
      }
    },
    [hasActivePrintJob, manualItemsList, printFiles, printOptions, clearCart, loadManuals]
  );

  const value = {
    printFiles,
    setPrintFiles,
    printOptions,
    setPrintOptions,
    printJobAdded,
    hasActivePrintJob,
    totalPrintPages,
    draftPrintPricing,
    commitPrintJob,
    removePrintFile,
    clearPrintJob,

    manualCart,
    studentName,
    setStudentName,
    rollNumber,
    setRollNumber,
    manualItemsList,
    totalManualCount,
    setManualQuantity,
    adjustManualQuantity,
    removeManualFromCart,

    manuals,
    semesters,
    manualsLoading,
    manualsError,
    loadManuals,

    trayItemCount,
    trayPricing,
    drawerOpen,
    setDrawerOpen,
    lastOrder,
    setLastOrder,
    submitOrder,
    clearCart,
    toastMessage,
    flashToast,
    toastBanner,
    showBanner,
    dismissBanner,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider.');
  }
  return ctx;
}
