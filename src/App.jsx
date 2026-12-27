import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Package,
  FileText,
  Clock,
  Calculator,
  BarChart3,
  Sparkles,
  Plus,
  Trash2,
  Edit3,
  Printer,
  Share2,
  Camera,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  Building2,
  Coins,
  Banknote,
  Download,
  X,
  Send,
  Search,
  ChevronRight,
  ArrowRight,
  Eye,
  Menu,
  Users,
  Lock,
  LogOut,
  Database
} from 'lucide-react';
import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot
} from 'firebase/firestore';

// --- CONFIGURACIÓN SEGURA DE FIREBASE ---
const appId = typeof __app_id !== 'undefined' ? __app_id : 'el-pilar-erp';
const defaultFirebaseConfig = {
  apiKey: "AIzaSyBotmy4f6IIa_0x6eS1HyL1Gl_jkJ4WioY",
  authDomain: "el-pilar-erp.firebaseapp.com",
  projectId: "el-pilar-erp",
  storageBucket: "el-pilar-erp.firebasestorage.app",
  messagingSenderId: "887386511692",
  appId: "1:887386511692:web:87a27701ae965a1e9d17e9",
  measurementId: "G-TPTBLC357L"
};

let auth = null;
let db = null;

try {
  const firebaseConfig =
    typeof __firebase_config !== 'undefined' && __firebase_config
      ? JSON.parse(__firebase_config)
      : defaultFirebaseConfig;
  const firebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  auth = getAuth(firebaseApp);
  db = getFirestore(firebaseApp);
} catch (err) {
  console.warn('Modo local activo (sin config de Firebase):', err);
}

// --- CONSTANTES DEL NEGOCIO ---
const ACCOUNTS = [
  { id: 'banco', label: 'Cuenta Bancaria (Bs. / € BCV)', short: 'Banco', icon: Building2, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200' },
  { id: 'usdt', label: 'Saldo en USDT (Binance)', short: 'USDT', icon: Coins, color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  { id: 'divisas', label: 'Fondo en Divisas (USD Efectivo)', short: 'Divisas USD', icon: Banknote, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200' }
];

const EXPENSE_RUBROS = [
  'Materia prima',
  'Logística',
  'Sueldos',
  'Depósito',
  'Gastos'
];

const INITIAL_INVENTORY = [
  { id: 'z1', code: 'Z-10x10', measure: '10x10 cm', stock: 0, cost: 0, price: 0 },
  { id: 'z2', code: 'Z-10x15', measure: '10x15 cm', stock: 0, cost: 0, price: 0 },
  { id: 'z3', code: 'Z-10x20', measure: '10x20 cm', stock: 0, cost: 0, price: 0 },
  { id: 'z4', code: 'Z-12x12', measure: '12x12 cm', stock: 0, cost: 0, price: 0 },
  { id: 'z5', code: 'Z-12x15', measure: '12x15 cm', stock: 0, cost: 0, price: 0 },
  { id: 'z6', code: 'Z-12x20', measure: '12x20 cm', stock: 0, cost: 0, price: 0 },
  { id: 'z7', code: 'Z-15x15', measure: '15x15 cm', stock: 0, cost: 0, price: 0 },
  { id: 'z8', code: 'Z-15x20', measure: '15x20 cm', stock: 0, cost: 0, price: 0 },
  { id: 'z9', code: 'Z-20x20', measure: '20x20 cm', stock: 0, cost: 0, price: 0 }
];

const todayISO = () => new Date().toISOString().split('T')[0];
const currentMonthISO = () => new Date().toISOString().slice(0, 7);

const formatMonthLabel = (isoMonth) => {
  if (!isoMonth) return '';
  const [y, m] = isoMonth.split('-');
  const names = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];
  const idx = parseInt(m, 10) - 1;
  return `${names[idx] || m} ${y}`;
};

const addDaysISO = (dateStr, days) => {
  const base = dateStr ? new Date(dateStr + 'T12:00:00') : new Date();
  base.setDate(base.getDate() + (Number(days) || 0));
  return base.toISOString().split('T')[0];
};

const getDueCountdown = (dueDateStr) => {
  if (!dueDateStr) return '';
  const today = new Date(todayISO() + 'T12:00:00');
  const due = new Date(dueDateStr + 'T12:00:00');
  const diffDays = Math.round((due - today) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return `Vencida hace ${Math.abs(diffDays)} día(s)`;
  if (diffDays === 0) return 'Vence hoy';
  return `Vence en ${diffDays} día(s)`;
};

const formatMoney = (val) => {
  const num = Number(val) || 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
};

const getAccountLabel = (id) => ACCOUNTS.find((a) => a.id === id)?.short || id;

const cleanPhoneForWhatsApp = (phone) => {
  if (!phone) return '';
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) digits = '58' + digits.slice(1);
  if (digits.length === 10 && digits.startsWith('4')) digits = '58' + digits;
  return digits;
};

const INITIAL_DATA = {
  inventory: [
    { id: 'z1', code: 'Z-10x10', measure: '10x10 cm', stock: 35, cost: 4.5, price: 7.5 },
    { id: 'z2', code: 'Z-10x15', measure: '10x15 cm', stock: 28, cost: 5.2, price: 8.5 },
    { id: 'z3', code: 'Z-10x20', measure: '10x20 cm', stock: 20, cost: 6.0, price: 9.8 },
    { id: 'z4', code: 'Z-12x12', measure: '12x12 cm', stock: 42, cost: 5.5, price: 9.0 },
    { id: 'z5', code: 'Z-12x15', measure: '12x15 cm', stock: 30, cost: 6.2, price: 10.2 },
    { id: 'z6', code: 'Z-12x20', measure: '12x20 cm', stock: 18, cost: 7.0, price: 11.5 },
    { id: 'z7', code: 'Z-15x15', measure: '15x15 cm', stock: 50, cost: 6.8, price: 11.0 },
    { id: 'z8', code: 'Z-15x20', measure: '15x20 cm', stock: 24, cost: 7.5, price: 12.5 },
    { id: 'z9', code: 'Z-20x20', measure: '20x20 cm', stock: 15, cost: 8.8, price: 14.5 }
  ],
  clients: [
    { id: 'cli_1', name: 'Ferretería El Castello C.A.', rif: 'J-40123456-1', phone: '0414-4123456', zone: 'Castello, Valencia', createdAt: '2026-10-02' },
    { id: 'cli_2', name: 'Materiales Paraparal', rif: 'J-31567890-4', phone: '0412-5551234', zone: 'Paraparal, Los Guayos', createdAt: '2026-10-05' },
    { id: 'cli_3', name: 'Constructora La Isabelica', rif: 'J-29876543-2', phone: '0424-4098765', zone: 'La Isabelica, Valencia', createdAt: '2026-10-12' },
    { id: 'cli_4', name: 'Depósito Guacara Norte', rif: 'J-41223344-5', phone: '0416-7778899', zone: 'Guacara, Carabobo', createdAt: '2026-11-03' },
    { id: 'cli_5', name: 'Hierros San Diego', rif: 'J-50011223-9', phone: '0414-9988776', zone: 'San Diego, Carabobo', createdAt: '2026-11-18' }
  ],
  transactions: [
    { id: 'tx_101', date: '2026-12-03', type: 'salida', description: 'Atado de 500 cabillas 6m (alambrón)', amount: 420, account: 'divisas', rubro: 'Materia prima' },
    { id: 'tx_102', date: '2026-12-05', type: 'ingreso', description: 'Cobro NE-0006 - Ferretería El Castello C.A.', amount: 280, account: 'banco', rubro: '' },
    { id: 'tx_103', date: '2026-12-08', type: 'salida', description: 'Flete y combustible ruta Valencia-Guacara', amount: 65, account: 'divisas', rubro: 'Logística' },
    { id: 'tx_104', date: '2026-12-12', type: 'salida', description: 'Pago semanal ayudantes taller', amount: 150, account: 'banco', rubro: 'Sueldos' },
    { id: 'tx_105', date: '2026-12-15', type: 'ingreso', description: 'Cobro NE-0007 - Hierros San Diego', amount: 345, account: 'usdt', rubro: '' },
    { id: 'tx_106', date: '2026-12-18', type: 'salida', description: 'Alquiler galpón Diciembre', amount: 200, account: 'usdt', rubro: 'Depósito' },
    { id: 'tx_107', date: '2026-12-20', type: 'salida', description: 'Bolsas plásticas y alambre de amarre', amount: 45, account: 'banco', rubro: 'Gastos' },
    { id: 'tx_108', date: '2026-12-22', type: 'ingreso', description: 'Venta mostrador zunchos 15x15', amount: 165, account: 'divisas', rubro: '' },
    { id: 'tx_201', date: '2026-11-04', type: 'salida', description: 'Compra bobina alambrón 5.2 mm', amount: 510, account: 'divisas', rubro: 'Materia prima' },
    { id: 'tx_202', date: '2026-11-07', type: 'ingreso', description: 'Cobro NE-0003 - Depósito Guacara Norte', amount: 490, account: 'banco', rubro: '' },
    { id: 'tx_203', date: '2026-11-12', type: 'salida', description: 'Despacho y transporte San Diego', amount: 75, account: 'banco', rubro: 'Logística' },
    { id: 'tx_204', date: '2026-11-15', type: 'salida', description: 'Nómina quincena Noviembre', amount: 280, account: 'usdt', rubro: 'Sueldos' },
    { id: 'tx_205', date: '2026-11-20', type: 'ingreso', description: 'Cobro NE-0004 - Materiales Paraparal', amount: 410, account: 'usdt', rubro: '' },
    { id: 'tx_206', date: '2026-11-25', type: 'salida', description: 'Mantenimiento cortadora y luz', amount: 85, account: 'banco', rubro: 'Gastos' },
    { id: 'tx_301', date: '2026-10-03', type: 'salida', description: 'Materia prima arranque Octubre', amount: 390, account: 'divisas', rubro: 'Materia prima' },
    { id: 'tx_302', date: '2026-10-09', type: 'ingreso', description: 'Cobro NE-0001 - Ferretería El Castello C.A.', amount: 360, account: 'banco', rubro: '' },
    { id: 'tx_303', date: '2026-10-14', type: 'salida', description: 'Sueldos operarios Octubre', amount: 240, account: 'divisas', rubro: 'Sueldos' },
    { id: 'tx_304', date: '2026-10-18', type: 'ingreso', description: 'Cobro NE-0002 - Constructora La Isabelica', amount: 520, account: 'divisas', rubro: '' },
    { id: 'tx_305', date: '2026-10-22', type: 'salida', description: 'Depósito / resguardo galpón Octubre', amount: 200, account: 'banco', rubro: 'Depósito' }
  ],
  notes: [
    {
      id: 'note_8',
      number: 'NE-0008',
      date: '2026-12-05',
      creditDays: 10,
      dueDate: '2026-12-15',
      clientName: 'Materiales Paraparal',
      clientRif: 'J-31567890-4',
      clientPhone: '0412-5551234',
      zone: 'Paraparal, Los Guayos',
      status: 'Pendiente',
      account: null,
      notesText: 'Despacho parcial en galpón.',
      items: [
        { itemId: 'z7', code: 'Z-15x15', measure: '15x15 cm', qty: 10, price: 11.0, subtotal: 110 },
        { itemId: 'z4', code: 'Z-12x12', measure: '12x12 cm', qty: 10, price: 9.0, subtotal: 90 }
      ],
      total: 200,
      photo: null
    },
    {
      id: 'note_9',
      number: 'NE-0009',
      date: '2026-12-22',
      creditDays: 15,
      dueDate: '2027-01-06',
      clientName: 'Constructora La Isabelica',
      clientRif: 'J-29876543-2',
      clientPhone: '0424-4098765',
      zone: 'La Isabelica, Valencia',
      status: 'Pendiente',
      account: null,
      notesText: 'Entregado con firma del encargado de obra.',
      items: [
        { itemId: 'z5', code: 'Z-12x15', measure: '12x15 cm', qty: 12, price: 10.2, subtotal: 122.4 },
        { itemId: 'z9', code: 'Z-20x20', measure: '20x20 cm', qty: 8, price: 14.5, subtotal: 116 }
      ],
      total: 238.4,
      photo: null
    },
    {
      id: 'note_7',
      number: 'NE-0007',
      date: '2026-12-15',
      creditDays: 0,
      dueDate: '2026-12-15',
      clientName: 'Hierros San Diego',
      clientRif: 'J-50011223-9',
      clientPhone: '0414-9988776',
      zone: 'San Diego, Carabobo',
      status: 'Pagada',
      account: 'usdt',
      notesText: 'Pago inmediato por Binance USDT.',
      items: [
        { itemId: 'z8', code: 'Z-15x20', measure: '15x20 cm', qty: 18, price: 12.5, subtotal: 225 },
        { itemId: 'z1', code: 'Z-10x10', measure: '10x10 cm', qty: 16, price: 7.5, subtotal: 120 }
      ],
      total: 345,
      photo: null
    },
    {
      id: 'note_6',
      number: 'NE-0006',
      date: '2026-12-05',
      creditDays: 0,
      dueDate: '2026-12-05',
      clientName: 'Ferretería El Castello C.A.',
      clientRif: 'J-40123456-1',
      clientPhone: '0414-4123456',
      zone: 'Castello, Valencia',
      status: 'Pagada',
      account: 'banco',
      notesText: '',
      items: [
        { itemId: 'z7', code: 'Z-15x15', measure: '15x15 cm', qty: 15, price: 11.0, subtotal: 165 },
        { itemId: 'z6', code: 'Z-12x20', measure: '12x20 cm', qty: 10, price: 11.5, subtotal: 115 }
      ],
      total: 280,
      photo: null
    },
    {
      id: 'note_4',
      number: 'NE-0004',
      date: '2026-11-20',
      creditDays: 7,
      dueDate: '2026-11-27',
      clientName: 'Materiales Paraparal',
      clientRif: 'J-31567890-4',
      clientPhone: '0412-5551234',
      zone: 'Paraparal, Los Guayos',
      status: 'Pagada',
      account: 'usdt',
      notesText: '',
      items: [
        { itemId: 'z7', code: 'Z-15x15', measure: '15x15 cm', qty: 20, price: 11.0, subtotal: 220 },
        { itemId: 'z5', code: 'Z-12x15', measure: '12x15 cm', qty: 10, price: 10.2, subtotal: 102 },
        { itemId: 'z2', code: 'Z-10x15', measure: '10x15 cm', qty: 10, price: 8.8, subtotal: 88 }
      ],
      total: 410,
      photo: null
    },
    {
      id: 'note_3',
      number: 'NE-0003',
      date: '2026-11-07',
      creditDays: 0,
      dueDate: '2026-11-07',
      clientName: 'Depósito Guacara Norte',
      clientRif: 'J-41223344-5',
      clientPhone: '0416-7778899',
      zone: 'Guacara, Carabobo',
      status: 'Pagada',
      account: 'banco',
      notesText: '',
      items: [
        { itemId: 'z4', code: 'Z-12x12', measure: '12x12 cm', qty: 25, price: 9.0, subtotal: 225 },
        { itemId: 'z8', code: 'Z-15x20', measure: '15x20 cm', qty: 21, price: 12.62, subtotal: 265 }
      ],
      total: 490,
      photo: null
    },
    {
      id: 'note_2',
      number: 'NE-0002',
      date: '2026-10-18',
      creditDays: 15,
      dueDate: '2026-11-02',
      clientName: 'Constructora La Isabelica',
      clientRif: 'J-29876543-2',
      clientPhone: '0424-4098765',
      zone: 'La Isabelica, Valencia',
      status: 'Pagada',
      account: 'divisas',
      notesText: '',
      items: [
        { itemId: 'z9', code: 'Z-20x20', measure: '20x20 cm', qty: 20, price: 14.5, subtotal: 290 },
        { itemId: 'z6', code: 'Z-12x20', measure: '12x20 cm', qty: 20, price: 11.5, subtotal: 230 }
      ],
      total: 520,
      photo: null
    },
    {
      id: 'note_1',
      number: 'NE-0001',
      date: '2026-10-09',
      creditDays: 0,
      dueDate: '2026-10-09',
      clientName: 'Ferretería El Castello C.A.',
      clientRif: 'J-40123456-1',
      clientPhone: '0414-4123456',
      zone: 'Castello, Valencia',
      status: 'Pagada',
      account: 'banco',
      notesText: '',
      items: [
        { itemId: 'z7', code: 'Z-15x15', measure: '15x15 cm', qty: 20, price: 11.0, subtotal: 220 },
        { itemId: 'z1', code: 'Z-10x10', measure: '10x10 cm', qty: 18, price: 7.78, subtotal: 140 }
      ],
      total: 360,
      photo: null
    }
  ],
  quotes: [
    {
      id: 'q_1',
      number: 'P-0001',
      date: '2026-12-23',
      validity: '7 días',
      clientName: 'Depósito Guacara Norte',
      clientRif: 'J-41223344-5',
      clientPhone: '0416-7778899',
      zone: 'Guacara, Carabobo',
      items: [
        { itemId: 'z7', code: 'Z-15x15', measure: '15x15 cm', qty: 15, price: 11.0, subtotal: 165 },
        { itemId: 'z4', code: 'Z-12x12', measure: '12x12 cm', qty: 10, price: 9.0, subtotal: 90 }
      ],
      total: 255,
      converted: false
    }
  ],
  noteCounter: 10,
  quoteCounter: 2
};

export default function App() {
  const [user, setUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState('local');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [data, setData] = useState({
    inventory: INITIAL_INVENTORY,
    clients: [],
    transactions: [],
    notes: [],
    quotes: [],
    noteCounter: 1,
    quoteCounter: 1
  });
  const [activeTab, setActiveTab] = useState('dashboard');
  const [toast, setToast] = useState(null);

  const [txMonthFilter, setTxMonthFilter] = useState(currentMonthISO());
  const [txTypeFilter, setTxTypeFilter] = useState('todos');
  const [txAccountFilter, setTxAccountFilter] = useState('todos');
  const [txRubroFilter, setTxRubroFilter] = useState('todos');
  const [reportMonth, setReportMonth] = useState(currentMonthISO());
  const [searchTerm, setSearchTerm] = useState('');

  const [showTxModal, setShowTxModal] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [txForm, setTxForm] = useState({
    date: todayISO(),
    type: 'ingreso',
    description: '',
    amount: '',
    account: 'banco',
    rubro: 'Materia prima'
  });

  const [showItemModal, setShowItemModal] = useState(false);
  const [newItemForm, setNewItemForm] = useState({
    code: '',
    measure: '',
    stock: 0,
    cost: 0,
    price: 0
  });

  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteForm, setNoteForm] = useState({
    date: todayISO(),
    creditDays: 0,
    dueDate: todayISO(),
    clientName: '',
    clientRif: '',
    clientPhone: '',
    zone: '',
    status: 'Pendiente',
    account: 'banco',
    notesText: '',
    items: [{ itemId: 'z1', qty: 1, price: 0 }]
  });
  const [previewDraftNote, setPreviewDraftNote] = useState(null);
  const [issuedSuccessNote, setIssuedSuccessNote] = useState(null);

  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [quoteForm, setQuoteForm] = useState({
    date: todayISO(),
    validity: '7 días',
    clientName: '',
    clientRif: '',
    clientPhone: '',
    zone: '',
    items: [{ itemId: 'z1', qty: 1, price: 0 }]
  });

  const [showClientModal, setShowClientModal] = useState(false);
  const [clientForm, setClientForm] = useState({ name: '', rif: '', phone: '', zone: '' });
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [clientSearch, setClientSearch] = useState('');
  const [viewDigitalNote, setViewDigitalNote] = useState(null);

  const [payModalNote, setPayModalNote] = useState(null);
  const [payAccount, setPayAccount] = useState('banco');

  const [printNote, setPrintNote] = useState(null);
  const [printReportMode, setPrintReportMode] = useState(false);
  const [photoPreview, setPhotoPreview] = useState(null);

  const [showAiDrawer, setShowAiDrawer] = useState(false);
  const [aiMessages, setAiMessages] = useState([
    {
      role: 'model',
      text: '¡Hola! Soy tu asistente Gemini conectado en vivo a El Pilar. Pregúntame sobre tu saldo en Banco, USDT o Divisas, cuentas por cobrar, gastos por rubro o paquetes despachados.'
    }
  ]);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const aiEndRef = useRef(null);

  const showNotification = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    if (!auth) return;
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.warn('Error auth Firebase:', err);
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !db) return;
    setSyncStatus('syncing');
    const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'el_pilar_data', 'state');
    const unsub = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const remote = snap.data();
          setData({
            inventory: remote.inventory?.length ? remote.inventory : INITIAL_INVENTORY,
            transactions: remote.transactions || [],
            notes: remote.notes || [],
            quotes: remote.quotes || [],
            clients: remote.clients || [],
            noteCounter: remote.noteCounter || 1,
            quoteCounter: remote.quoteCounter || 1
          });
        }
        setSyncStatus('synced');
      },
      (err) => {
        console.warn('Error lectura Firestore:', err);
        setSyncStatus('local');
      }
    );
    return () => unsub();
  }, [user]);

  const persistData = async (nextData) => {
    setData(nextData);
    if (!user || !db) return;
    try {
      setSyncStatus('syncing');
      const docRef = doc(db, 'artifacts', appId, 'users', user.uid, 'el_pilar_data', 'state');
      await setDoc(docRef, nextData);
      setSyncStatus('synced');
    } catch (err) {
      console.warn('Error guardando en Firestore:', err);
      setSyncStatus('local');
    }
  };

  const handleLoadDemoData = () => {
    persistData(INITIAL_DATA);
    showNotification('Datos de prueba cargados para probar teléfono y PC.');
  };

  const handleResetCleanData = () => {
    persistData({
      inventory: INITIAL_INVENTORY,
      clients: [],
      transactions: [],
      notes: [],
      quotes: [],
      noteCounter: 1,
      quoteCounter: 1
    });
    showNotification('Sistema limpio en cero, listo para operación real.');
  };

  const handleUnlock = (e) => {
    e.preventDefault();
    if (pinInput.trim() === '2026') {
      setIsUnlocked(true);
      setPinError('');
    } else {
      setPinError('PIN incorrecto. Usa 2026 para entrar.');
    }
  };

  useEffect(() => {
    if (showAiDrawer) {
      aiEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [aiMessages, showAiDrawer]);

  const accountBalances = useMemo(() => {
    const res = { banco: 0, usdt: 0, divisas: 0 };
    data.transactions.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'ingreso') res[tx.account] = (res[tx.account] || 0) + amt;
      else res[tx.account] = (res[tx.account] || 0) - amt;
    });
    return res;
  }, [data.transactions]);

  const totalLiquid = accountBalances.banco + accountBalances.usdt + accountBalances.divisas;

  const inventoryValue = useMemo(() => {
    return data.inventory.reduce((sum, item) => sum + (Number(item.stock) || 0) * (Number(item.cost) || 0), 0);
  }, [data.inventory]);

  const receivablesNotes = useMemo(() => {
    const today = todayISO();
    return data.notes
      .map((n) => {
        if (n.status === 'Pendiente' && n.dueDate && n.dueDate < today) {
          return { ...n, displayStatus: 'Vencida' };
        }
        return { ...n, displayStatus: n.status };
      })
      .filter((n) => n.displayStatus === 'Pendiente' || n.displayStatus === 'Vencida');
  }, [data.notes]);

  const totalReceivable = useMemo(() => {
    return receivablesNotes.reduce((sum, n) => sum + (Number(n.total) || 0), 0);
  }, [receivablesNotes]);

  const monthlyStats = useMemo(() => {
    const txs = data.transactions.filter((t) => (t.date || '').startsWith(reportMonth));
    const income = txs.filter((t) => t.type === 'ingreso').reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const expenses = txs.filter((t) => t.type === 'salida').reduce((s, t) => s + (Number(t.amount) || 0), 0);

    const byRubro = {};
    EXPENSE_RUBROS.forEach((r) => (byRubro[r] = 0));
    txs
      .filter((t) => t.type === 'salida')
      .forEach((t) => {
        const key = EXPENSE_RUBROS.includes(t.rubro) ? t.rubro : 'Gastos';
        byRubro[key] = (byRubro[key] || 0) + (Number(t.amount) || 0);
      });

    const monthNotes = data.notes.filter((n) => (n.date || '').startsWith(reportMonth));
    const byMeasure = {};
    let totalPackages = 0;
    monthNotes.forEach((n) => {
      (n.items || []).forEach((it) => {
        const qty = Number(it.qty) || 0;
        const label = it.measure ? it.measure.replace(/\s*cm$/i, '') : it.code;
        byMeasure[label] = (byMeasure[label] || 0) + qty;
        totalPackages += qty;
      });
    });

    return { income, expenses, net: income - expenses, byRubro, byMeasure, totalPackages };
  }, [data.transactions, data.notes, reportMonth]);

  const availableMonths = useMemo(() => {
    const set = new Set([currentMonthISO(), reportMonth]);
    data.transactions.forEach((t) => {
      if (t.date && t.date.length >= 7) set.add(t.date.slice(0, 7));
    });
    data.notes.forEach((n) => {
      if (n.date && n.date.length >= 7) set.add(n.date.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [data.transactions, data.notes, reportMonth]);

  const monthlyHistoryCards = useMemo(() => {
    return availableMonths.map((month) => {
      const txs = data.transactions.filter((t) => (t.date || '').startsWith(month));
      const income = txs.filter((t) => t.type === 'ingreso').reduce((s, t) => s + (Number(t.amount) || 0), 0);
      const expenses = txs.filter((t) => t.type === 'salida').reduce((s, t) => s + (Number(t.amount) || 0), 0);
      const monthNotes = data.notes.filter((n) => (n.date || '').startsWith(month));
      let packages = 0;
      monthNotes.forEach((n) => (n.items || []).forEach((it) => (packages += Number(it.qty) || 0)));
      return { month, label: formatMonthLabel(month), income, expenses, net: income - expenses, packages };
    });
  }, [availableMonths, data.transactions, data.notes]);

  const currentMonthPackages = useMemo(() => {
    const m = currentMonthISO();
    let total = 0;
    data.notes
      .filter((n) => (n.date || '').startsWith(m))
      .forEach((n) => (n.items || []).forEach((it) => (total += Number(it.qty) || 0)));
    return total;
  }, [data.notes]);

  const openNewTx = (presetType = 'ingreso') => {
    setEditingTx(null);
    setTxForm({
      date: todayISO(),
      type: presetType,
      description: '',
      amount: '',
      account: 'banco',
      rubro: 'Materia prima'
    });
    setShowTxModal(true);
  };

  const openEditTx = (tx) => {
    setEditingTx(tx);
    setTxForm({
      date: tx.date || todayISO(),
      type: tx.type || 'ingreso',
      description: tx.description || '',
      amount: tx.amount ?? '',
      account: tx.account || 'banco',
      rubro: tx.rubro || 'Materia prima'
    });
    setShowTxModal(true);
  };

  const saveTransaction = (e) => {
    e.preventDefault();
    const amount = Number(txForm.amount) || 0;
    if (!txForm.description.trim() || amount <= 0) {
      showNotification('Ingresa una descripción y un monto válido.', 'error');
      return;
    }
    const payload = {
      id: editingTx ? editingTx.id : `tx_${Date.now()}`,
      date: txForm.date || todayISO(),
      type: txForm.type,
      description: txForm.description.trim(),
      amount,
      account: txForm.account,
      rubro: txForm.type === 'salida' ? txForm.rubro : ''
    };
    const nextTxs = editingTx
      ? data.transactions.map((t) => (t.id === editingTx.id ? payload : t))
      : [payload, ...data.transactions];
    persistData({ ...data, transactions: nextTxs });
    setShowTxModal(false);
    setEditingTx(null);
    showNotification(editingTx ? 'Movimiento actualizado.' : 'Movimiento registrado.');
  };

  const deleteTransaction = (id) => {
    const nextTxs = data.transactions.filter((t) => t.id !== id);
    persistData({ ...data, transactions: nextTxs });
    showNotification('Movimiento eliminado.');
  };

  const updateInventoryField = (id, field, value) => {
    const numVal = Math.max(0, Number(value) || 0);
    const nextInv = data.inventory.map((item) =>
      item.id === id ? { ...item, [field]: numVal } : item
    );
    persistData({ ...data, inventory: nextInv });
  };

  const addCustomInventoryItem = (e) => {
    e.preventDefault();
    if (!newItemForm.code.trim() || !newItemForm.measure.trim()) {
      showNotification('Ingresa el código y la medida.', 'error');
      return;
    }
    const newItem = {
      id: `z_${Date.now()}`,
      code: newItemForm.code.trim().toUpperCase(),
      measure: newItemForm.measure.trim(),
      stock: Math.max(0, Number(newItemForm.stock) || 0),
      cost: Math.max(0, Number(newItemForm.cost) || 0),
      price: Math.max(0, Number(newItemForm.price) || 0)
    };
    persistData({ ...data, inventory: [...data.inventory, newItem] });
    setNewItemForm({ code: '', measure: '', stock: 0, cost: 0, price: 0 });
    setShowItemModal(false);
    showNotification(`Medida ${newItem.code} agregada al inventario.`);
  };

  const upsertClient = (currentClients, { name, rif, phone, zone }) => {
    const cleanName = (name || '').trim();
    if (!cleanName) return currentClients || [];
    const list = currentClients ? [...currentClients] : [];
    const idx = list.findIndex((c) => c.name.toLowerCase() === cleanName.toLowerCase());
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        rif: (rif || '').trim() || list[idx].rif || '',
        phone: (phone || '').trim() || list[idx].phone || '',
        zone: (zone || '').trim() || list[idx].zone || ''
      };
    } else {
      list.push({
        id: `cli_${Date.now()}`,
        name: cleanName,
        rif: (rif || '').trim(),
        phone: (phone || '').trim(),
        zone: (zone || '').trim(),
        createdAt: todayISO()
      });
    }
    return list;
  };

  const handleSaveManualClient = (e) => {
    e.preventDefault();
    if (!clientForm.name.trim()) {
      showNotification('Ingresa el nombre del cliente.', 'error');
      return;
    }
    const nextClients = upsertClient(data.clients, clientForm);
    persistData({ ...data, clients: nextClients });
    setClientForm({ name: '', rif: '', phone: '', zone: '' });
    setShowClientModal(false);
    showNotification('Cliente guardado en la base de datos.');
  };

  const handleNoteClientNameChange = (val) => {
    const match = (data.clients || []).find((c) => c.name.toLowerCase() === val.trim().toLowerCase());
    if (match) {
      setNoteForm((prev) => ({
        ...prev,
        clientName: val,
        clientRif: match.rif || prev.clientRif,
        clientPhone: match.phone || prev.clientPhone,
        zone: match.zone || prev.zone
      }));
    } else {
      setNoteForm((prev) => ({ ...prev, clientName: val }));
    }
  };

  const handleQuoteClientNameChange = (val) => {
    const match = (data.clients || []).find((c) => c.name.toLowerCase() === val.trim().toLowerCase());
    if (match) {
      setQuoteForm((prev) => ({
        ...prev,
        clientName: val,
        clientRif: match.rif || prev.clientRif,
        clientPhone: match.phone || prev.clientPhone,
        zone: match.zone || prev.zone
      }));
    } else {
      setQuoteForm((prev) => ({ ...prev, clientName: val }));
    }
  };

  const openNewNote = () => {
    const first = data.inventory[0] || { id: 'z1', price: 0 };
    const today = todayISO();
    setNoteForm({
      date: today,
      creditDays: 0,
      dueDate: today,
      clientName: '',
      clientRif: '',
      clientPhone: '',
      zone: '',
      status: 'Pendiente',
      account: 'banco',
      notesText: '',
      items: [{ itemId: first.id, qty: '', price: first.price || 0 }]
    });
    setPreviewDraftNote(null);
    setShowNoteModal(true);
  };

  const updateNoteCreditDays = (daysVal) => {
    const days = Math.max(0, parseInt(daysVal, 10) || 0);
    setNoteForm((prev) => ({
      ...prev,
      creditDays: days,
      dueDate: addDaysISO(prev.date, days),
      status: days === 0 ? 'Pagada' : 'Pendiente'
    }));
  };

  const handleNoteDateChange = (newDate) => {
    setNoteForm((prev) => ({
      ...prev,
      date: newDate,
      dueDate: addDaysISO(newDate, prev.creditDays)
    }));
  };

  const buildDraftNote = () => {
    if (!noteForm.clientName.trim()) {
      showNotification('Ingresa el nombre del cliente.', 'error');
      return null;
    }
    const validItems = noteForm.items
      .filter((it) => Number(it.qty) > 0)
      .map((it) => {
        const inv = data.inventory.find((i) => i.id === it.itemId);
        return {
          itemId: it.itemId,
          code: inv?.code || 'Z',
          measure: inv?.measure || '',
          qty: Number(it.qty) || 0,
          price: Number(it.price) || 0,
          subtotal: (Number(it.qty) || 0) * (Number(it.price) || 0)
        };
      });
    if (!validItems.length) {
      showNotification('Agrega al menos 1 paquete de zunchos.', 'error');
      return null;
    }
    const total = validItems.reduce((s, i) => s + i.subtotal, 0);
    const number = `NE-${String(data.noteCounter).padStart(4, '0')}`;
    const creditDays = Math.max(0, Number(noteForm.creditDays) || 0);
    return {
      id: `note_${Date.now()}`,
      number,
      date: noteForm.date,
      creditDays,
      dueDate: noteForm.dueDate || addDaysISO(noteForm.date, creditDays),
      clientName: noteForm.clientName.trim(),
      clientRif: (noteForm.clientRif || '').trim().toUpperCase(),
      clientPhone: noteForm.clientPhone.trim(),
      zone: noteForm.zone.trim(),
      status: noteForm.status,
      account: noteForm.status === 'Pagada' ? noteForm.account : null,
      notesText: noteForm.notesText.trim(),
      items: validItems,
      total,
      photo: null
    };
  };

  const handleOpenPreview = () => {
    const draft = buildDraftNote();
    if (draft) {
      setPreviewDraftNote(draft);
    }
  };

  const handleNoteItemChange = (idx, field, val) => {
    const nextItems = [...noteForm.items];
    if (field === 'itemId') {
      const invItem = data.inventory.find((i) => i.id === val);
      nextItems[idx] = { ...nextItems[idx], itemId: val, price: invItem ? invItem.price : 0 };
    } else {
      nextItems[idx] = { ...nextItems[idx], [field]: val };
    }
    setNoteForm({ ...noteForm, items: nextItems });
  };

  const commitDeliveryNote = (newNote) => {
    const nextInv = data.inventory.map((inv) => {
      const matched = newNote.items.filter((vi) => vi.itemId === inv.id);
      if (!matched.length) return inv;
      const deducted = matched.reduce((s, m) => s + m.qty, 0);
      return { ...inv, stock: Math.max(0, (Number(inv.stock) || 0) - deducted) };
    });

    let nextTxs = data.transactions;
    if (newNote.status === 'Pagada' && newNote.total > 0) {
      nextTxs = [
        {
          id: `tx_${Date.now()}`,
          date: newNote.date,
          type: 'ingreso',
          description: `Cobro ${newNote.number} - ${newNote.clientName}`,
          amount: Number(newNote.total) || 0,
          account: newNote.account || 'banco',
          rubro: ''
        },
        ...data.transactions
      ];
    }

    const nextClients = upsertClient(data.clients, {
      name: newNote.clientName,
      rif: newNote.clientRif,
      phone: newNote.clientPhone,
      zone: newNote.zone
    });

    persistData({
      ...data,
      inventory: nextInv,
      notes: [newNote, ...data.notes],
      transactions: nextTxs,
      clients: nextClients,
      noteCounter: data.noteCounter + 1
    });
    setPreviewDraftNote(null);
    setShowNoteModal(false);
    setIssuedSuccessNote(newNote);
    showNotification(`Nota ${newNote.number} emitida e inventario actualizado.`);
  };

  const saveDeliveryNote = (e) => {
    e.preventDefault();
    const draft = buildDraftNote();
    if (draft) commitDeliveryNote(draft);
  };

  const handleUploadPhoto = (noteId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 700;
        const scale = img.width > maxW ? maxW / img.width : 1;
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.65);
        const nextNotes = data.notes.map((n) => (n.id === noteId ? { ...n, photo: compressed } : n));
        persistData({ ...data, notes: nextNotes });
        showNotification('Foto de nota firmada adjuntada.');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const confirmMarkAsPaid = () => {
    if (!payModalNote) return;
    const nextNotes = data.notes.map((n) =>
      n.id === payModalNote.id ? { ...n, status: 'Pagada', account: payAccount } : n
    );
    const newTx = {
      id: `tx_${Date.now()}`,
      date: todayISO(),
      type: 'ingreso',
      description: `Cobro ${payModalNote.number} - ${payModalNote.clientName}`,
      amount: Number(payModalNote.total) || 0,
      account: payAccount,
      rubro: ''
    };
    persistData({ ...data, notes: nextNotes, transactions: [newTx, ...data.transactions] });
    setPayModalNote(null);
    showNotification(`Nota ${payModalNote.number} marcada como Pagada.`);
  };

  const sendOverdueWhatsApp = (note) => {
    const phone = cleanPhoneForWhatsApp(note.clientPhone);
    const msg = `Hola ${note.clientName}, le saludamos de *El Pilar - Fábrica de Zunchos*.\n\nLe escribimos cordialmente para recordarle el saldo pendiente de la nota de entrega *${note.number}* con vencimiento el ${note.dueDate} por un monto de *${formatMoney(note.total)}*.\n\nQuedamos atentos para coordinar el pago. ¡Gracias por su confianza!`;
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  const openNewQuote = () => {
    const first = data.inventory[0] || { id: 'z1', price: 0 };
    setQuoteForm({
      date: todayISO(),
      validity: '7 días',
      clientName: '',
      clientRif: '',
      clientPhone: '',
      zone: '',
      items: [{ itemId: first.id, qty: 1, price: first.price || 0 }]
    });
    setShowQuoteModal(true);
  };

  const handleQuoteItemChange = (idx, field, val) => {
    const nextItems = [...quoteForm.items];
    if (field === 'itemId') {
      const invItem = data.inventory.find((i) => i.id === val);
      nextItems[idx] = { ...nextItems[idx], itemId: val, price: invItem ? invItem.price : 0 };
    } else {
      nextItems[idx] = { ...nextItems[idx], [field]: val };
    }
    setQuoteForm({ ...quoteForm, items: nextItems });
  };

  const saveQuote = (e) => {
    e.preventDefault();
    if (!quoteForm.clientName.trim()) {
      showNotification('Ingresa el nombre del cliente.', 'error');
      return;
    }
    const validItems = quoteForm.items
      .filter((it) => Number(it.qty) > 0)
      .map((it) => {
        const inv = data.inventory.find((i) => i.id === it.itemId);
        return {
          itemId: it.itemId,
          code: inv?.code || 'Z',
          measure: inv?.measure || '',
          qty: Number(it.qty) || 0,
          price: Number(it.price) || 0,
          subtotal: (Number(it.qty) || 0) * (Number(it.price) || 0)
        };
      });
    if (!validItems.length) {
      showNotification('Agrega al menos 1 ítem al presupuesto.', 'error');
      return;
    }
    const total = validItems.reduce((s, i) => s + i.subtotal, 0);
    const number = `P-${String(data.quoteCounter).padStart(4, '0')}`;
    const newQuote = {
      id: `q_${Date.now()}`,
      number,
      date: quoteForm.date,
      validity: quoteForm.validity,
      clientName: quoteForm.clientName.trim(),
      clientRif: (quoteForm.clientRif || '').trim().toUpperCase(),
      clientPhone: quoteForm.clientPhone.trim(),
      zone: quoteForm.zone.trim(),
      items: validItems,
      total,
      converted: false
    };
    const nextClients = upsertClient(data.clients, {
      name: newQuote.clientName,
      rif: newQuote.clientRif,
      phone: newQuote.clientPhone,
      zone: newQuote.zone
    });
    persistData({ ...data, quotes: [newQuote, ...data.quotes], clients: nextClients, quoteCounter: data.quoteCounter + 1 });
    setShowQuoteModal(false);
    showNotification(`Presupuesto ${number} creado.`);
  };

  const shareQuoteWhatsApp = (q) => {
    const phone = cleanPhoneForWhatsApp(q.clientPhone);
    const lines = q.items
      .map((i) => `• ${i.code} (${i.measure}): ${i.qty} paq x ${formatMoney(i.price)} = ${formatMoney(i.subtotal)}`)
      .join('\n');
    const msg = `*EL PILAR - Fábrica de Zunchos*\nPresupuesto: *${q.number}*\nCliente: ${q.clientName}\nFecha: ${q.date} (Validez: ${q.validity})\n\n${lines}\n\n*Total Estimado: ${formatMoney(q.total)}*\n\n¡Estamos a su orden en Valencia, Carabobo!`;
    const url = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  const convertQuoteToNote = (q) => {
    const number = `NE-${String(data.noteCounter).padStart(4, '0')}`;
    const newNote = {
      id: `note_${Date.now()}`,
      number,
      date: todayISO(),
      dueDate: todayISO(),
      clientName: q.clientName,
      clientPhone: q.clientPhone,
      zone: q.zone,
      status: 'Pendiente',
      account: null,
      notesText: `Convertida desde presupuesto ${q.number}`,
      items: q.items,
      total: q.total,
      photo: null
    };
    const nextInv = data.inventory.map((inv) => {
      const matched = q.items.filter((vi) => vi.itemId === inv.id);
      if (!matched.length) return inv;
      const deducted = matched.reduce((s, m) => s + m.qty, 0);
      return { ...inv, stock: Math.max(0, (Number(inv.stock) || 0) - deducted) };
    });
    const nextQuotes = data.quotes.map((item) => (item.id === q.id ? { ...item, converted: true } : item));
    persistData({
      ...data,
      inventory: nextInv,
      notes: [newNote, ...data.notes],
      quotes: nextQuotes,
      noteCounter: data.noteCounter + 1
    });
    showNotification(`Presupuesto convertido en Nota ${number}.`);
    setActiveTab('notes');
  };

  const exportMonthlyCSV = () => {
    const rows = [
      ['REPORTE MENSUAL EL PILAR - FABRICA DE ZUNCHOS', reportMonth],
      [],
      ['RESUMEN FINANCIERO'],
      ['Total Ingresos', monthlyStats.income.toFixed(2)],
      ['Total Salidas', monthlyStats.expenses.toFixed(2)],
      ['Flujo Neto', monthlyStats.net.toFixed(2)],
      [],
      ['SALIDAS POR RUBRO'],
      ...EXPENSE_RUBROS.map((r) => [r, (monthlyStats.byRubro[r] || 0).toFixed(2)]),
      [],
      ['PAQUETES DESPACHADOS POR MEDIDA'],
      ...Object.entries(monthlyStats.byMeasure).map(([m, q]) => [m, q]),
      ['TOTAL PAQUETES MES', monthlyStats.totalPackages]
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ElPilar_Reporte_${reportMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification('Reporte CSV descargado.');
  };

  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintNote(null);
      setPrintReportMode(false);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const triggerPrintNote = (note) => {
    setPrintReportMode(false);
    setPrintNote(note);
    showNotification('Abriendo diálogo de impresión (Formato Carta)...');
    setTimeout(() => {
      try {
        window.print();
      } catch (err) {
        console.warn('Error al imprimir:', err);
        showNotification('No se pudo abrir la impresora desde este navegador.', 'error');
      }
    }, 300);
  };

  const triggerTestPrint = () => {
    const sampleNote = {
      id: 'test_print',
      number: 'PRUEBA-0001',
      date: todayISO(),
      creditDays: 15,
      dueDate: addDaysISO(todayISO(), 15),
      clientName: 'Cliente de Prueba - El Pilar',
      clientRif: 'J-00000000-0',
      clientPhone: '0414-0000000',
      zone: 'Valencia, Carabobo',
      status: 'Pendiente',
      notesText: 'Esta es una nota de prueba para verificar la conexión y alineación de tu impresora en Formato Carta.',
      items: [
        { code: 'Z-15x15', measure: '15x15 cm', qty: 10, price: 15, subtotal: 150 },
        { code: 'Z-12x12', measure: '12x12 cm', qty: 5, price: 12, subtotal: 60 }
      ],
      total: 210
    };
    triggerPrintNote(sampleNote);
  };

  const triggerPrintReport = () => {
    setPrintNote(null);
    setPrintReportMode(true);
    setTimeout(() => {
      try {
        window.print();
      } catch (err) {
        console.warn('Error al imprimir:', err);
      }
    }, 300);
  };

  const sendAiPrompt = async (e) => {
    e?.preventDefault();
    const prompt = aiInput.trim();
    if (!prompt || aiLoading) return;
    setAiMessages((prev) => [...prev, { role: 'user', text: prompt }]);
    setAiInput('');
    setAiLoading(true);

    const snapshot = {
      empresa: 'El Pilar - Fábrica de Zunchos (Valencia, Carabobo)',
      saldos: {
        cuentaBancaria: accountBalances.banco,
        saldoUSDT: accountBalances.usdt,
        fondoDivisasUSD: accountBalances.divisas,
        totalLiquido: totalLiquid
      },
      valorInventarioAlCosto: inventoryValue,
      totalPorCobrar: totalReceivable,
      notasPendientesOVencidas: receivablesNotes.length,
      mesActualReporte: reportMonth,
      ingresosMes: monthlyStats.income,
      salidasMes: monthlyStats.expenses,
      flujoNetoMes: monthlyStats.net,
      salidasPorRubroMes: monthlyStats.byRubro,
      paquetesDespachadosPorMedidaMes: monthlyStats.byMeasure,
      totalPaquetesDespachadosMes: monthlyStats.totalPackages
    };

    const systemPrompt = `Eres el asistente financiero y operativo integrado en el sistema ERP de "El Pilar", fábrica de zunchos en Valencia, Venezuela. Responde siempre en español, de forma directa, clara y práctica usando exactamente estos datos en tiempo real: ${JSON.stringify(snapshot)}. Si el usuario pregunta por un dato que está en 0, indícale que aún no ha cargado registros o costos en ese módulo.`;

    try {
      const apiKey = '';
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          systemInstruction: { parts: [{ text: systemPrompt }] }
        })
      });
      const json = await res.json();
      const reply = json?.candidates?.[0]?.content?.parts?.[0]?.text || 'No pude generar respuesta en este momento.';
      setAiMessages((prev) => [...prev, { role: 'model', text: reply }]);
    } catch (err) {
      setAiMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: 'Hubo un problema de conexión con Gemini. Verifica tu red e intenta de nuevo.'
        }
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const filteredTransactions = useMemo(() => {
    return data.transactions.filter((t) => {
      if (txMonthFilter && !(t.date || '').startsWith(txMonthFilter)) return false;
      if (txTypeFilter !== 'todos' && t.type !== txTypeFilter) return false;
      if (txAccountFilter !== 'todos' && t.account !== txAccountFilter) return false;
      if (txRubroFilter !== 'todos' && t.rubro !== txRubroFilter) return false;
      return true;
    });
  }, [data.transactions, txMonthFilter, txTypeFilter, txAccountFilter, txRubroFilter]);

  const navItems = [
    { id: 'dashboard', label: 'Resumen', icon: LayoutDashboard },
    { id: 'cashflow', label: 'Caja', icon: ArrowLeftRight },
    { id: 'inventory', label: 'Inventario', icon: Package },
    { id: 'notes', label: 'Notas', icon: FileText },
    { id: 'receivables', label: 'Por Cobrar', icon: Clock, badge: receivablesNotes.length },
    { id: 'clients', label: 'Clientes', icon: Users },
    { id: 'quotes', label: 'Presupuestos', icon: Calculator },
    { id: 'report', label: 'Cierre Mes', icon: BarChart3 }
  ];

  if (!isUnlocked) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <form
          onSubmit={handleUnlock}
          className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl space-y-6 text-center"
        >
          <div className="w-16 h-16 rounded-2xl bg-amber-500 text-slate-950 font-black text-3xl flex items-center justify-center mx-auto shadow-lg">
            P
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900">EL PILAR</h1>
            <p className="text-xs font-bold uppercase tracking-widest text-amber-600">
              Fábrica de Zunchos • Sistema Administrativo
            </p>
          </div>
          <div className="space-y-2 text-left">
            <label className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> PIN de acceso
            </label>
            <input
              type="password"
              inputMode="numeric"
              placeholder="Ingresa tu PIN (2026)"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="w-full border-2 border-slate-200 focus:border-amber-500 rounded-xl px-4 py-3 text-center text-lg font-black tracking-widest outline-none"
              autoFocus
            />
            {pinError && <p className="text-xs font-bold text-rose-600 text-center">{pinError}</p>}
          </div>
          <button
            type="submit"
            className="w-full bg-slate-900 hover:bg-slate-800 text-amber-400 font-black py-3.5 rounded-xl shadow-md transition-all"
          >
            Entrar al Sistema
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 font-sans flex flex-col md:flex-row">
      <style>{`
        @media print {
          @page { size: letter portrait; margin: 12mm; }
          html, body { background: white !important; margin: 0 !important; padding: 0 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .no-print { display: none !important; }
          .print-only { display: block !important; width: 100% !important; max-width: 100% !important; margin: 0 !important; padding: 0 !important; }
        }
        .print-only { display: none; }
      `}</style>

      {printNote && !printReportMode && (
        <div className="print-only p-8 bg-white text-slate-900 max-w-4xl mx-auto">
          <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4 mb-6">
            <div>
              <h1 className="text-3xl font-black tracking-tight text-slate-900">EL PILAR</h1>
              <p className="text-sm font-semibold text-amber-600 uppercase tracking-widest">Fábrica de Zunchos</p>
              <p className="text-xs text-slate-500 mt-1">Valencia, Carabobo, Venezuela</p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase font-bold text-slate-500">Nota de Entrega</p>
              <p className="text-2xl font-black text-slate-900">{printNote.number}</p>
              <p className="text-xs text-slate-600 mt-1">Fecha: {printNote.date}</p>
              <p className="text-xs text-slate-600">Vence: {printNote.dueDate}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200 mb-6 text-sm">
            <div>
              <p className="text-xs font-bold uppercase text-slate-500">Cliente</p>
              <p className="font-bold text-slate-900 text-base">{printNote.clientName}</p>
              {printNote.clientRif && <p className="text-slate-700 font-semibold text-xs">RIF: {printNote.clientRif}</p>}
              {printNote.clientPhone && <p className="text-slate-600">Tel: {printNote.clientPhone}</p>}
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-slate-500">Zona / Dirección</p>
              <p className="text-slate-800">{printNote.zone || 'Valencia, Carabobo'}</p>
              <p className="text-xs mt-1 font-semibold">
                Condición: {Number(printNote.creditDays) > 0 ? `Crédito ${printNote.creditDays} días` : 'Contado (0 días)'}
              </p>
              <p className="text-xs font-semibold text-slate-700">
                Estado: {printNote.status} • Vence: {printNote.dueDate}
              </p>
            </div>
          </div>

          <table className="w-full text-sm border-collapse mb-6">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="p-2.5 text-left">Código</th>
                <th className="p-2.5 text-left">Medida Zuncho</th>
                <th className="p-2.5 text-right">Paquetes</th>
                <th className="p-2.5 text-right">Precio Unit.</th>
                <th className="p-2.5 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {(printNote.items || []).map((it, idx) => (
                <tr key={idx} className="border-b border-slate-200">
                  <td className="p-2.5 font-mono font-semibold">{it.code}</td>
                  <td className="p-2.5">{it.measure}</td>
                  <td className="p-2.5 text-right font-bold">{it.qty}</td>
                  <td className="p-2.5 text-right">{formatMoney(it.price)}</td>
                  <td className="p-2.5 text-right font-bold">{formatMoney(it.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end mb-10">
            <div className="w-64 bg-slate-900 text-white p-4 rounded-lg">
              <div className="flex justify-between items-center text-lg font-black">
                <span>TOTAL:</span>
                <span>{formatMoney(printNote.total)}</span>
              </div>
            </div>
          </div>

          {printNote.notesText && (
            <p className="text-xs text-slate-600 mb-12 border-t pt-3">
              <strong>Observaciones:</strong> {printNote.notesText}
            </p>
          )}

          <div className="grid grid-cols-2 gap-12 mt-16 text-center text-xs text-slate-600">
            <div className="border-t border-slate-400 pt-2">Entregado por El Pilar</div>
            <div className="border-t border-slate-400 pt-2">Recibido conforme (Firma y Sello)</div>
          </div>
        </div>
      )}

      {printReportMode && (
        <div className="print-only p-8 bg-white text-slate-900 max-w-4xl mx-auto">
          <div className="border-b-2 border-slate-900 pb-4 mb-6 flex justify-between items-end">
            <div>
              <h1 className="text-2xl font-black">EL PILAR - FÁBRICA DE ZUNCHOS</h1>
              <p className="text-sm text-slate-600">Reporte de Cierre Mensual</p>
            </div>
            <p className="text-lg font-bold text-amber-600">Período: {reportMonth}</p>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="border p-4 rounded">
              <p className="text-xs text-slate-500 uppercase font-bold">Total Ingresos</p>
              <p className="text-xl font-black text-emerald-700">{formatMoney(monthlyStats.income)}</p>
            </div>
            <div className="border p-4 rounded">
              <p className="text-xs text-slate-500 uppercase font-bold">Total Salidas</p>
              <p className="text-xl font-black text-rose-700">{formatMoney(monthlyStats.expenses)}</p>
            </div>
            <div className="border p-4 rounded">
              <p className="text-xs text-slate-500 uppercase font-bold">Flujo Neto</p>
              <p className="text-xl font-black text-slate-900">{formatMoney(monthlyStats.net)}</p>
            </div>
          </div>

          <h2 className="text-sm font-black uppercase bg-slate-100 p-2 border-l-4 border-amber-500 mb-3">
            Detalle de Salidas por Rubro
          </h2>
          <table className="w-full text-sm border-collapse mb-6">
            <tbody>
              {EXPENSE_RUBROS.map((r) => (
                <tr key={r} className="border-b">
                  <td className="p-2 font-medium">{r}</td>
                  <td className="p-2 text-right font-bold">{formatMoney(monthlyStats.byRubro[r] || 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2 className="text-sm font-black uppercase bg-slate-100 p-2 border-l-4 border-slate-900 mb-3">
            Paquetes Despachados por Medida
          </h2>
          <table className="w-full text-sm border-collapse mb-4">
            <tbody>
              {Object.entries(monthlyStats.byMeasure).map(([m, q]) => (
                <tr key={m} className="border-b">
                  <td className="p-2 font-medium">Medida {m}</td>
                  <td className="p-2 text-right font-bold">{q} paquetes</td>
                </tr>
              ))}
              <tr className="bg-slate-900 text-white font-black">
                <td className="p-2.5">TOTAL MES</td>
                <td className="p-2.5 text-right">{monthlyStats.totalPackages} paquetes este mes</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <aside className="no-print hidden md:flex flex-col w-64 bg-slate-900 text-slate-100 shrink-0 border-r border-slate-800">
        <div className="p-5 border-b border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-black text-xl shadow-lg">
            P
          </div>
          <div>
            <h1 className="font-black text-lg leading-tight tracking-tight">El Pilar</h1>
            <p className="text-xs text-amber-400 font-semibold">Fábrica de Zunchos</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                      active ? 'bg-slate-950 text-amber-400' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <button
            onClick={() => setShowAiDrawer(true)}
            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white py-2.5 px-3 rounded-xl text-sm font-bold shadow-md transition-all"
          >
            <Sparkles className="w-4 h-4" />
            Asistente Gemini
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={handleLoadDemoData}
              className="bg-slate-800 hover:bg-slate-700 text-amber-400 text-[11px] font-bold py-1.5 px-2 rounded-lg flex items-center justify-center gap-1"
              title="Cargar datos de prueba"
            >
              <Database className="w-3 h-3" /> Demo
            </button>
            <button
              onClick={handleResetCleanData}
              className="bg-slate-800 hover:bg-rose-900/60 text-slate-300 text-[11px] font-bold py-1.5 px-2 rounded-lg flex items-center justify-center gap-1"
              title="Dejar en cero"
            >
              <Trash2 className="w-3 h-3" /> Limpiar
            </button>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
            <button
              onClick={() => setIsUnlocked(false)}
              className="flex items-center gap-1 hover:text-white"
              title="Cerrar sesión"
            >
              <LogOut className="w-3 h-3" /> Salir
            </button>
            <span className="flex items-center gap-1">
              <span
                className={`w-2 h-2 rounded-full ${
                  syncStatus === 'synced'
                    ? 'bg-emerald-400'
                    : syncStatus === 'syncing'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-slate-500'
                }`}
              />
              {syncStatus === 'synced' ? 'Nube' : syncStatus === 'syncing' ? 'Sinc.' : 'Local'}
            </span>
          </div>
        </div>
      </aside>

      <div className="no-print flex-1 flex flex-col min-w-0 pb-20 md:pb-6">
        <header className="md:hidden bg-slate-900 text-white px-4 py-3 flex items-center justify-between sticky top-0 z-30 shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-black">
              P
            </div>
            <div>
              <h1 className="font-black text-base leading-none">El Pilar</h1>
              <p className="text-[10px] text-amber-400 font-semibold">Fábrica de Zunchos</p>
            </div>
          </div>
          <button
            onClick={() => setShowAiDrawer(true)}
            className="flex items-center gap-1.5 bg-indigo-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Gemini
          </button>
        </header>

        {toast && (
          <div className="fixed top-4 right-4 z-50 animate-bounce">
            <div
              className={`px-4 py-3 rounded-xl shadow-xl text-sm font-bold flex items-center gap-2 ${
                toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-amber-400 border border-amber-500/40'
              }`}
            >
              {toast.type === 'error' ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
              {toast.msg}
            </div>
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto space-y-6">
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-black text-slate-900">Panel Principal</h2>
                  <p className="text-sm text-slate-500">Control operativo y flujo de caja de El Pilar</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={openNewNote}
                    className="bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-sm"
                  >
                    <FileText className="w-4 h-4 text-amber-400" />
                    Nueva Nota
                  </button>
                  <button
                    onClick={openNewQuote}
                    className="bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl flex items-center gap-2"
                  >
                    <Calculator className="w-4 h-4 text-slate-600" />
                    Presupuesto
                  </button>
                  <button
                    onClick={() => openNewTx('ingreso')}
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    Movimiento
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Saldo Líquido por Cuenta
                  </h3>
                  <span className="text-sm font-black text-slate-900">
                    Total Consolidado: {formatMoney(totalLiquid)}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {ACCOUNTS.map((acc) => {
                    const Icon = acc.icon;
                    return (
                      <div
                        key={acc.id}
                        className={`bg-white rounded-2xl p-5 border ${acc.border} shadow-sm flex items-start justify-between`}
                      >
                        <div>
                          <p className="text-xs font-bold text-slate-500 uppercase">{acc.label}</p>
                          <p className={`text-2xl font-black mt-2 ${accountBalances[acc.id] < 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                            {formatMoney(accountBalances[acc.id])}
                          </p>
                        </div>
                        <div className={`p-3 rounded-xl ${acc.bg} ${acc.color}`}>
                          <Icon className="w-6 h-6" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-300 uppercase">Inventario al Costo</p>
                    <Package className="w-5 h-5 text-amber-400" />
                  </div>
                  <p className="text-2xl font-black mt-2">{formatMoney(inventoryValue)}</p>
                  <button
                    onClick={() => setActiveTab('inventory')}
                    className="text-xs text-amber-400 font-semibold mt-2 flex items-center gap-1 hover:underline"
                  >
                    Editar precios y costos <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-500 uppercase">Total por Cobrar</p>
                    <Clock className="w-5 h-5 text-rose-500" />
                  </div>
                  <p className="text-2xl font-black text-rose-600 mt-2">{formatMoney(totalReceivable)}</p>
                  <p className="text-xs text-slate-500 mt-2">
                    {receivablesNotes.length} nota(s) pendiente(s) o vencida(s)
                  </p>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-500 uppercase">Paquetes Despachados</p>
                    <BarChart3 className="w-5 h-5 text-emerald-600" />
                  </div>
                  <p className="text-2xl font-black text-slate-900 mt-2">{currentMonthPackages} paq.</p>
                  <p className="text-xs text-slate-500 mt-2">Acumulado del mes actual</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="font-black text-slate-900">Últimos Movimientos</h3>
                  <button
                    onClick={() => setActiveTab('cashflow')}
                    className="text-xs font-bold text-amber-600 hover:underline"
                  >
                    Ver todos
                  </button>
                </div>
                {data.transactions.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-400">
                    Aún no hay movimientos registrados. Usa el botón <strong>Movimiento</strong> para iniciar.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.transactions.slice(0, 5).map((tx) => (
                      <div key={tx.id} className="p-4 flex items-center justify-between text-sm">
                        <div>
                          <p className="font-bold text-slate-900">{tx.description}</p>
                          <p className="text-xs text-slate-500">
                            {tx.date} • {getAccountLabel(tx.account)} {tx.rubro ? `• ${tx.rubro}` : ''}
                          </p>
                        </div>
                        <span
                          className={`font-black ${
                            tx.type === 'ingreso' ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {tx.type === 'ingreso' ? '+' : '-'}
                          {formatMoney(tx.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'cashflow' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-slate-900">Entradas y Salidas</h2>
                  <p className="text-sm text-slate-500">Flujo de caja separado por cuenta y rubro</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => openNewTx('ingreso')}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" /> Ingreso
                  </button>
                  <button
                    onClick={() => openNewTx('salida')}
                    className="bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" /> Salida
                  </button>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div>
                  <label className="text-xs font-bold text-slate-500 block mb-1">Mes</label>
                  <input
                    type="month"
                    value={txMonthFilter}
                    onChange={(e) => setTxMonthFilter(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 block mb-1">Tipo</label>
                  <select
                    value={txTypeFilter}
                    onChange={(e) => setTxTypeFilter(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                  >
                    <option value="todos">Todos</option>
                    <option value="ingreso">Ingresos</option>
                    <option value="salida">Salidas</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 block mb-1">Cuenta</label>
                  <select
                    value={txAccountFilter}
                    onChange={(e) => setTxAccountFilter(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                  >
                    <option value="todos">Todas</option>
                    {ACCOUNTS.map((a) => (
                      <option key={a.id} value={a.id}>{a.short}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 block mb-1">Rubro (Salidas)</label>
                  <select
                    value={txRubroFilter}
                    onChange={(e) => setTxRubroFilter(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5"
                  >
                    <option value="todos">Todos</option>
                    {EXPENSE_RUBROS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>

              {(() => {
                const ingresosList = filteredTransactions.filter((t) => t.type === 'ingreso');
                const salidasList = filteredTransactions.filter((t) => t.type === 'salida');
                const totalIngresos = ingresosList.reduce((s, t) => s + (Number(t.amount) || 0), 0);
                const totalSalidas = salidasList.reduce((s, t) => s + (Number(t.amount) || 0), 0);

                return (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm overflow-hidden flex flex-col">
                      <div className="p-4 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
                        <div>
                          <h3 className="font-black text-emerald-900">Entradas / Ingresos</h3>
                          <p className="text-xs text-emerald-700">{ingresosList.length} movimiento(s)</p>
                        </div>
                        <span className="text-lg font-black text-emerald-700">+{formatMoney(totalIngresos)}</span>
                      </div>
                      <div className="divide-y divide-slate-100 flex-1">
                        {ingresosList.length === 0 ? (
                          <p className="p-8 text-center text-sm text-slate-400">
                            No hay ingresos en este filtro.
                          </p>
                        ) : (
                          ingresosList.map((tx) => (
                            <div key={tx.id} className="p-3.5 hover:bg-emerald-50/40 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 text-sm truncate">{tx.description}</p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {tx.date} • <span className="font-bold text-slate-700">{getAccountLabel(tx.account)}</span>
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-black text-emerald-600 text-sm">+{formatMoney(tx.amount)}</span>
                                <button onClick={() => openEditTx(tx)} className="p-1 text-slate-400 hover:text-slate-900" title="Editar"><Edit3 className="w-4 h-4" /></button>
                                <button onClick={() => deleteTransaction(tx.id)} className="p-1 text-slate-400 hover:text-rose-600" title="Eliminar"><Trash2 className="w-4 h-4" /></button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-rose-200 shadow-sm overflow-hidden flex flex-col">
                      <div className="p-4 bg-rose-50 border-b border-rose-200 flex items-center justify-between">
                        <div>
                          <h3 className="font-black text-rose-900">Salidas / Gastos</h3>
                          <p className="text-xs text-rose-700">{salidasList.length} movimiento(s)</p>
                        </div>
                        <span className="text-lg font-black text-rose-700">-{formatMoney(totalSalidas)}</span>
                      </div>
                      <div className="divide-y divide-slate-100 flex-1">
                        {salidasList.length === 0 ? (
                          <p className="p-8 text-center text-sm text-slate-400">
                            No hay salidas ni gastos en este filtro.
                          </p>
                        ) : (
                          salidasList.map((tx) => (
                            <div key={tx.id} className="p-3.5 hover:bg-rose-50/40 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 text-sm truncate">{tx.description}</p>
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {tx.date} • <span className="font-bold text-slate-700">{getAccountLabel(tx.account)}</span>
                                  {tx.rubro ? ` • ${tx.rubro}` : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-black text-rose-600 text-sm">-{formatMoney(tx.amount)}</span>
                                <button onClick={() => openEditTx(tx)} className="p-1 text-slate-400 hover:text-slate-900" title="Editar"><Edit3 className="w-4 h-4" /></button>
                                <button onClick={() => deleteTransaction(tx.id)} className="p-1 text-slate-400 hover:text-rose-600" title="Eliminar"><Trash2 className="w-4 h-4" /></button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {activeTab === 'inventory' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-slate-900">Inventario de Zunchos</h2>
                  <p className="text-sm text-slate-500">Carga tu stock, costo unitario y precio de venta.</p>
                </div>
                <button
                  onClick={() => setShowItemModal(true)}
                  className="bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold px-4 py-2.5 rounded-xl flex items-center gap-2"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  Nueva Medida
                </button>
              </div>

              <div className="bg-slate-900 text-white p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm">
                <div>
                  <p className="text-xs font-bold uppercase text-amber-400">Capital Total en Inventario (al costo)</p>
                  <p className="text-3xl font-black mt-1">{formatMoney(inventoryValue)}</p>
                </div>
                <p className="text-xs text-slate-300">
                  {data.inventory.reduce((s, i) => s + (Number(i.stock) || 0), 0)} paquetes totales en almacén
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-900 text-white text-xs uppercase">
                    <tr>
                      <th className="p-3">Código</th>
                      <th className="p-3">Medida</th>
                      <th className="p-3 text-right">Stock (Paq.)</th>
                      <th className="p-3 text-right">Costo Unit. ($)</th>
                      <th className="p-3 text-right">Precio Venta ($)</th>
                      <th className="p-3 text-right">Valor al Costo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.inventory.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="p-3 font-mono font-bold text-slate-900">{item.code}</td>
                        <td className="p-3 font-semibold text-slate-700">{item.measure}</td>
                        <td className="p-3 text-right">
                          <input
                            type="number"
                            min="0"
                            value={item.stock}
                            onChange={(e) => updateInventoryField(item.id, 'stock', e.target.value)}
                            className="w-20 border border-slate-300 rounded-lg px-2 py-1 text-right font-bold"
                          />
                        </td>
                        <td className="p-3 text-right">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.cost}
                            onChange={(e) => updateInventoryField(item.id, 'cost', e.target.value)}
                            className="w-24 border border-slate-300 rounded-lg px-2 py-1 text-right"
                          />
                        </td>
                        <td className="p-3 text-right">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.price}
                            onChange={(e) => updateInventoryField(item.id, 'price', e.target.value)}
                            className="w-24 border border-slate-300 rounded-lg px-2 py-1 text-right font-bold text-emerald-700"
                          />
                        </td>
                        <td className="p-3 text-right font-black text-slate-900 whitespace-nowrap">
                          {formatMoney((Number(item.stock) || 0) * (Number(item.cost) || 0))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-slate-900">Notas de Entrega</h2>
                  <p className="text-sm text-slate-500">Emisión digital, impresión Formato Carta y descuento automático</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={triggerTestPrint}
                    className="bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-sm font-bold px-4 py-2.5 rounded-xl flex items-center gap-2"
                  >
                    <Printer className="w-4 h-4 text-amber-600" />
                    Probar Impresora
                  </button>
                  <button
                    onClick={openNewNote}
                    className="bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold px-4 py-2.5 rounded-xl flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4 text-amber-400" />
                    Nueva Nota
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Buscar por número de nota, cliente, RIF o zona..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 text-sm"
                />
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-900 text-white text-xs uppercase">
                    <tr>
                      <th className="p-3">N° Nota</th>
                      <th className="p-3">Fecha / Vence</th>
                      <th className="p-3">Cliente</th>
                      <th className="p-3">Estado</th>
                      <th className="p-3 text-right">Total</th>
                      <th className="p-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.notes
                      .filter((n) => {
                        const q = searchTerm.toLowerCase();
                        return (
                          !q ||
                          (n.number || '').toLowerCase().includes(q) ||
                          (n.clientName || '').toLowerCase().includes(q) ||
                          (n.clientRif || '').toLowerCase().includes(q) ||
                          (n.zone || '').toLowerCase().includes(q)
                        );
                      })
                      .map((note) => (
                        <tr key={note.id} className="hover:bg-slate-50">
                          <td className="p-3 font-mono font-bold text-slate-900">{note.number}</td>
                          <td className="p-3 text-xs text-slate-600">
                            <div>{note.date}</div>
                            <div className="font-semibold text-amber-700">Vence: {note.dueDate}</div>
                          </td>
                          <td className="p-3">
                            <div className="font-bold text-slate-900">{note.clientName}</div>
                            <div className="text-xs text-slate-500">{note.clientRif || note.zone || 'Valencia'}</div>
                          </td>
                          <td className="p-3">
                            <span
                              className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                note.status === 'Pagada'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {note.status}
                            </span>
                          </td>
                          <td className="p-3 text-right font-black text-slate-900">{formatMoney(note.total)}</td>
                          <td className="p-3 text-right whitespace-nowrap space-x-1">
                            <button onClick={() => setViewDigitalNote(note)} className="p-1.5 text-slate-600 hover:text-slate-900" title="Ver Nota Digital"><Eye className="w-4 h-4" /></button>
                            <button onClick={() => triggerPrintNote(note)} className="p-1.5 text-amber-600 hover:text-amber-800" title="Imprimir Formato Carta"><Printer className="w-4 h-4" /></button>
                            <button onClick={() => sendOverdueWhatsApp(note)} className="p-1.5 text-emerald-600 hover:text-emerald-800" title="Enviar por WhatsApp"><Share2 className="w-4 h-4" /></button>
                          </td>
                        </tr>
                      ))}
                    {data.notes.length === 0 && (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-400">
                          Aún no hay notas de entrega emitidas.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'receivables' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-slate-900">Notas por Cobrar</h2>
                  <p className="text-sm text-slate-500">Seguimiento de crédito, foto firmada y recordatorios por WhatsApp</p>
                </div>
                <div className="bg-rose-50 border border-rose-200 px-4 py-2 rounded-xl text-right">
                  <p className="text-[11px] font-bold uppercase text-rose-600">Total Pendiente</p>
                  <p className="text-xl font-black text-rose-700">{formatMoney(totalReceivable)}</p>
                </div>
              </div>

              {receivablesNotes.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                  <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                  <p className="font-bold text-slate-900">¡Todo al día!</p>
                  <p className="text-sm text-slate-500">No tienes notas pendientes ni vencidas por cobrar.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {receivablesNotes.map((note) => {
                    const isOverdue = note.displayStatus === 'Vencida';
                    return (
                      <div
                        key={note.id}
                        className={`bg-white rounded-2xl border-2 p-5 shadow-sm space-y-4 ${
                          isOverdue ? 'border-rose-300' : 'border-amber-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-black text-slate-900">{note.number}</span>
                              <span
                                className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${
                                  isOverdue ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {note.displayStatus}
                              </span>
                            </div>
                            <h3 className="font-black text-lg text-slate-900 mt-1">{note.clientName}</h3>
                            <p className="text-xs text-slate-500">
                              Emisión: {note.date} • Vence: <strong>{note.dueDate}</strong>
                            </p>
                            <p className={`text-xs font-bold mt-0.5 ${isOverdue ? 'text-rose-600' : 'text-amber-700'}`}>
                              {getDueCountdown(note.dueDate)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-slate-400 font-bold uppercase">Saldo</p>
                            <p className="text-2xl font-black text-slate-900">{formatMoney(note.total)}</p>
                          </div>
                        </div>

                        {note.photo && (
                          <div className="flex items-center gap-3 bg-slate-50 p-2 rounded-xl border border-slate-200">
                            <img
                              src={note.photo}
                              alt="Nota firmada"
                              onClick={() => setPhotoPreview(note.photo)}
                              className="w-12 h-12 object-cover rounded-lg cursor-pointer border"
                            />
                            <span className="text-xs font-semibold text-slate-600">
                              Foto firmada adjunta (pulsa para ampliar)
                            </span>
                          </div>
                        )}

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
                          <button
                            onClick={() => setViewDigitalNote(note)}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold py-2 px-2 rounded-xl flex items-center justify-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> Ver Nota
                          </button>

                          <label className="bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold py-2 px-2 rounded-xl flex items-center justify-center gap-1 cursor-pointer">
                            <Camera className="w-3.5 h-3.5" /> {note.photo ? 'Cambiar Foto' : 'Subir Foto'}
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              className="hidden"
                              onChange={(e) => handleUploadPhoto(note.id, e)}
                            />
                          </label>

                          <button
                            onClick={() => sendOverdueWhatsApp(note)}
                            className="bg-green-500 hover:bg-green-600 text-white text-xs font-bold py-2 px-2 rounded-xl flex items-center justify-center gap-1"
                          >
                            <Share2 className="w-3.5 h-3.5" /> WhatsApp
                          </button>

                          <button
                            onClick={() => {
                              setPayAccount('banco');
                              setPayModalNote(note);
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2 px-2 rounded-xl flex items-center justify-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Pagada
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'clients' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-slate-900">Clientes</h2>
                  <p className="text-sm text-slate-500">Base de datos e historial de notas despachadas</p>
                </div>
                <button
                  onClick={() => setShowClientModal(true)}
                  className="bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold px-4 py-2.5 rounded-xl flex items-center gap-2"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  Nuevo Cliente
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Buscar cliente por nombre, RIF o zona..."
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 text-sm"
                />
              </div>

              {(data.clients || []).length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-400">
                  Aún no hay clientes registrados.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(data.clients || [])
                    .filter((c) => {
                      const q = clientSearch.toLowerCase();
                      return (
                        !q ||
                        (c.name || '').toLowerCase().includes(q) ||
                        (c.rif || '').toLowerCase().includes(q) ||
                        (c.zone || '').toLowerCase().includes(q)
                      );
                    })
                    .map((cli) => {
                      const cliNotes = data.notes.filter(
                        (n) => (n.clientName || '').toLowerCase() === (cli.name || '').toLowerCase()
                      );
                      const totalOps = cliNotes.reduce((s, n) => s + (Number(n.total) || 0), 0);
                      const pendingOps = cliNotes
                        .filter((n) => n.status !== 'Pagada')
                        .reduce((s, n) => s + (Number(n.total) || 0), 0);

                      return (
                        <div key={cli.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <h3 className="font-black text-slate-900">{cli.name}</h3>
                              <p className="text-xs text-slate-500">
                                {cli.rif ? `RIF: ${cli.rif}` : 'Sin RIF'} • {cli.zone || 'Sin zona'}
                              </p>
                              {cli.phone && <p className="text-xs text-slate-600 mt-0.5">Tel: {cli.phone}</p>}
                            </div>
                            <span className="text-xs font-bold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-full">
                              {cliNotes.length} nota(s)
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl">
                            <div>
                              <p className="text-slate-500 font-semibold">Total Operaciones</p>
                              <p className="font-black text-slate-900 text-sm">{formatMoney(totalOps)}</p>
                            </div>
                            <div>
                              <p className="text-slate-500 font-semibold">Por Cobrar</p>
                              <p className="font-black text-rose-600 text-sm">{formatMoney(pendingOps)}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'quotes' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-slate-900">Presupuestos</h2>
                  <p className="text-sm text-slate-500">Cotiza rápido y convierte en Nota de Entrega con 1 clic</p>
                </div>
                <button
                  onClick={openNewQuote}
                  className="bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold px-4 py-2.5 rounded-xl flex items-center gap-2"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  Nuevo Presupuesto
                </button>
              </div>

              {data.quotes.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-400">
                  Aún no hay presupuestos creados.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.quotes.map((q) => (
                    <div key={q.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="font-mono font-black text-slate-900">{q.number}</span>
                          <h3 className="font-black text-lg text-slate-900">{q.clientName}</h3>
                          <p className="text-xs text-slate-500">{q.date} • Validez: {q.validity}</p>
                        </div>
                        <span className="text-xl font-black text-slate-900">{formatMoney(q.total)}</span>
                      </div>
                      <div className="flex gap-2 pt-2 border-t border-slate-100">
                        <button
                          onClick={() => shareQuoteWhatsApp(q)}
                          className="flex-1 bg-green-500 hover:bg-green-600 text-white text-xs font-bold py-2 rounded-xl flex items-center justify-center gap-1"
                        >
                          <Share2 className="w-3.5 h-3.5" /> WhatsApp
                        </button>
                        {!q.converted ? (
                          <button
                            onClick={() => convertQuoteToNote(q)}
                            className="flex-1 bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold py-2 rounded-xl flex items-center justify-center gap-1"
                          >
                            <ArrowRight className="w-3.5 h-3.5" /> Convertir a Nota
                          </button>
                        ) : (
                          <span className="flex-1 text-center bg-emerald-50 text-emerald-700 text-xs font-bold py-2 rounded-xl">
                            Ya convertida
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'report' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black text-slate-900">Cierre de Mes</h2>
                  <p className="text-sm text-slate-500">Estadísticas mensuales, salidas por rubro y paquetes despachados</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={exportMonthlyCSV}
                    className="bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-xs sm:text-sm font-bold px-3.5 py-2.5 rounded-xl flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" /> Exportar CSV
                  </button>
                  <button
                    onClick={triggerPrintReport}
                    className="bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs sm:text-sm font-bold px-3.5 py-2.5 rounded-xl flex items-center gap-2"
                  >
                    <Printer className="w-4 h-4" /> Imprimir Cierre
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                  Historial de Meses (Pulsa un mes para ver sus estadísticas)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {monthlyHistoryCards.map((mc) => {
                    const isSelected = mc.month === reportMonth;
                    return (
                      <button
                        key={mc.month}
                        type="button"
                        onClick={() => setReportMonth(mc.month)}
                        className={`text-left p-4 rounded-2xl border-2 transition-all shadow-sm ${
                          isSelected
                            ? 'bg-slate-900 text-white border-amber-500 ring-2 ring-amber-400/40'
                            : 'bg-white text-slate-900 border-slate-200 hover:border-amber-400'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="font-black text-sm">{mc.label}</span>
                          {isSelected && (
                            <span className="text-[10px] font-black uppercase bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full">
                              Activo
                            </span>
                          )}
                        </div>
                        <p className={`text-xs font-semibold ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                          Neto:{' '}
                          <span className={`font-black ${mc.net >= 0 ? (isSelected ? 'text-emerald-400' : 'text-emerald-600') : (isSelected ? 'text-rose-400' : 'text-rose-600')}`}>
                            {formatMoney(mc.net)}
                          </span>
                        </p>
                        <p className={`text-xs mt-1 ${isSelected ? 'text-amber-300' : 'text-slate-600'}`}>
                          {mc.packages} paq. despachados
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <h3 className="text-base font-black text-slate-900">
                  Estadísticas de {formatMonthLabel(reportMonth)}
                </h3>
                <span className="text-xs font-mono font-bold text-slate-500">{reportMonth}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-emerald-200 p-5">
                  <p className="text-xs font-bold text-slate-500 uppercase">Total Ingresos del Mes</p>
                  <p className="text-3xl font-black text-emerald-600 mt-1">{formatMoney(monthlyStats.income)}</p>
                </div>
                <div className="bg-white rounded-2xl border border-rose-200 p-5">
                  <p className="text-xs font-bold text-slate-500 uppercase">Total Salidas del Mes</p>
                  <p className="text-3xl font-black text-rose-600 mt-1">{formatMoney(monthlyStats.expenses)}</p>
                </div>
                <div className="bg-slate-900 text-white rounded-2xl p-5">
                  <p className="text-xs font-bold text-amber-400 uppercase">Utilidad / Flujo Neto</p>
                  <p className="text-3xl font-black mt-1">{formatMoney(monthlyStats.net)}</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="font-black text-slate-900 mb-4">Desglose de Salidas por Rubro</h3>
                <div className="space-y-3">
                  {EXPENSE_RUBROS.map((rubro) => {
                    const val = monthlyStats.byRubro[rubro] || 0;
                    const pct = monthlyStats.expenses > 0 ? Math.min(100, (val / monthlyStats.expenses) * 100) : 0;
                    return (
                      <div key={rubro}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="font-semibold text-slate-700">{rubro}</span>
                          <span className="font-black text-slate-900">
                            {formatMoney(val)} <span className="text-xs font-normal text-slate-400">({pct.toFixed(0)}%)</span>
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                          <div className="bg-amber-500 h-full rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <h3 className="font-black text-slate-900">Paquetes Despachados por Medida</h3>
                  <span className="bg-slate-900 text-amber-400 text-sm font-black px-3.5 py-1.5 rounded-xl">
                    Total mes: {monthlyStats.totalPackages} paquetes este mes
                  </span>
                </div>
                {Object.keys(monthlyStats.byMeasure).length === 0 ? (
                  <p className="text-sm text-slate-400 py-4 text-center">
                    No hubo despachos registrados en {reportMonth}.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {Object.entries(monthlyStats.byMeasure).map(([measure, qty]) => (
                      <div key={measure} className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex justify-between items-center">
                        <span className="font-mono font-bold text-slate-700">{measure}</span>
                        <span className="text-lg font-black text-slate-900">{qty}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 bg-slate-900 text-slate-300 border-t border-slate-800 flex justify-around py-1.5 px-1 z-30">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center px-2 py-1 rounded-lg text-[10px] font-bold relative ${
                active ? 'text-amber-400' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="mt-0.5">{item.label}</span>
              {item.badge > 0 && (
                <span className="absolute -top-0.5 right-0.5 bg-rose-500 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
        <button
          onClick={() => setActiveTab(activeTab === 'quotes' ? 'report' : 'quotes')}
          className={`flex flex-col items-center px-2 py-1 rounded-lg text-[10px] font-bold ${
            activeTab === 'quotes' || activeTab === 'report' ? 'text-amber-400' : 'text-slate-400'
          }`}
        >
          <BarChart3 className="w-5 h-5" />
          <span className="mt-0.5">Más</span>
        </button>
      </nav>

      {showTxModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={saveTransaction} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-black">{editingTx ? 'Editar Movimiento' : 'Registrar Movimiento'}</h3>
              <button type="button" onClick={() => setShowTxModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setTxForm({ ...txForm, type: 'ingreso' })} className={`py-2 rounded-xl text-sm font-bold border ${txForm.type === 'ingreso' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-600'}`}>Ingreso</button>
              <button type="button" onClick={() => setTxForm({ ...txForm, type: 'salida' })} className={`py-2 rounded-xl text-sm font-bold border ${txForm.type === 'salida' ? 'bg-rose-600 text-white border-rose-600' : 'bg-slate-50 text-slate-600'}`}>Salida / Gasto</button>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Fecha</label>
              <input type="date" value={txForm.date} onChange={(e) => setTxForm({ ...txForm, date: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm mt-1" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500">Descripción</label>
              <input type="text" placeholder="Ej. Compra atado cabillas / Cobro cliente" value={txForm.description} onChange={(e) => setTxForm({ ...txForm, description: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm mt-1" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-500">Monto ($)</label>
                <input type="number" step="0.01" min="0.01" value={txForm.amount} onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm mt-1" required />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">Cuenta</label>
                <select value={txForm.account} onChange={(e) => setTxForm({ ...txForm, account: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm mt-1">
                  {ACCOUNTS.map((a) => <option key={a.id} value={a.id}>{a.short}</option>)}
                </select>
              </div>
            </div>
            {txForm.type === 'salida' && (
              <div>
                <label className="text-xs font-bold text-slate-500">Rubro (Obligatorio para salidas)</label>
                <select value={txForm.rubro} onChange={(e) => setTxForm({ ...txForm, rubro: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm mt-1">
                  {EXPENSE_RUBROS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
            )}
            <button type="submit" className="w-full bg-slate-900 text-amber-400 font-black py-3 rounded-xl">Guardar Movimiento</button>
          </form>
        </div>
      )}

      {showItemModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={addCustomInventoryItem} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-black">Nueva Medida de Zuncho</h3>
              <button type="button" onClick={() => setShowItemModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-500">Código</label>
                <input type="text" placeholder="Z-15x25" value={newItemForm.code} onChange={(e) => setNewItemForm({ ...newItemForm, code: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm mt-1" required />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">Medida</label>
                <input type="text" placeholder="15x25 cm" value={newItemForm.measure} onChange={(e) => setNewItemForm({ ...newItemForm, measure: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm mt-1" required />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div><label className="text-xs font-bold text-slate-500">Stock</label><input type="number" value={newItemForm.stock} onChange={(e) => setNewItemForm({ ...newItemForm, stock: e.target.value })} className="w-full border border-slate-300 rounded-xl px-2 py-2 text-sm mt-1" /></div>
              <div><label className="text-xs font-bold text-slate-500">Costo ($)</label><input type="number" step="0.01" value={newItemForm.cost} onChange={(e) => setNewItemForm({ ...newItemForm, cost: e.target.value })} className="w-full border border-slate-300 rounded-xl px-2 py-2 text-sm mt-1" /></div>
              <div><label className="text-xs font-bold text-slate-500">Precio ($)</label><input type="number" step="0.01" value={newItemForm.price} onChange={(e) => setNewItemForm({ ...newItemForm, price: e.target.value })} className="w-full border border-slate-300 rounded-xl px-2 py-2 text-sm mt-1" /></div>
            </div>
            <button type="submit" className="w-full bg-slate-900 text-amber-400 font-black py-3 rounded-xl">Agregar al Inventario</button>
          </form>
        </div>
      )}

      {showNoteModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={saveDeliveryNote} className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl my-8">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-black">Nueva Nota de Entrega</h3>
              <button type="button" onClick={() => setShowNoteModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <datalist id="el-pilar-clients">
              {(data.clients || []).map((c) => <option key={c.id} value={c.name} />)}
            </datalist>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input type="text" list="el-pilar-clients" placeholder="Nombre del cliente (recuerda datos)" value={noteForm.clientName} onChange={(e) => handleNoteClientNameChange(e.target.value)} className="border border-slate-300 rounded-xl px-3 py-2 text-sm" required />
              <input type="text" placeholder="RIF del cliente (ej. J-12345678-9)" value={noteForm.clientRif} onChange={(e) => setNoteForm({ ...noteForm, clientRif: e.target.value.toUpperCase() })} className="border border-slate-300 rounded-xl px-3 py-2 text-sm uppercase font-mono" />
              <input type="text" placeholder="Teléfono WhatsApp (ej. 0414...)" value={noteForm.clientPhone} onChange={(e) => setNoteForm({ ...noteForm, clientPhone: e.target.value })} className="border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <input type="text" placeholder="Zona / Dirección (ej. Guacara, San Diego)" value={noteForm.zone} onChange={(e) => setNoteForm({ ...noteForm, zone: e.target.value })} className="border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <div>
                <label className="text-xs font-bold text-slate-500">Fecha emisión</label>
                <input type="date" value={noteForm.date} onChange={(e) => handleNoteDateChange(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500">Fecha vencimiento (automática)</label>
                <input type="date" value={noteForm.dueDate} onChange={(e) => setNoteForm({ ...noteForm, dueDate: e.target.value })} className="w-full border border-amber-400 bg-amber-50 font-bold text-slate-900 rounded-xl px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-black uppercase text-slate-700">Condición de pago / Días de crédito</label>
                <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2.5 py-0.5 rounded-full">
                  {Number(noteForm.creditDays) > 0 ? `Crédito ${noteForm.creditDays} días • Vence el ${noteForm.dueDate}` : 'Contado (0 días)'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[0, 7, 15, 21, 30].map((d) => (
                  <button key={d} type="button" onClick={() => updateNoteCreditDays(d)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${Number(noteForm.creditDays) === d ? 'bg-slate-900 text-amber-400 border-slate-900' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'}`}>
                    {d === 0 ? 'Contado (0 d)' : `${d} días`}
                  </button>
                ))}
                <div className="flex items-center gap-1.5 ml-auto">
                  <span className="text-xs font-semibold text-slate-500">Otro:</span>
                  <input type="number" min="0" value={noteForm.creditDays} onChange={(e) => updateNoteCreditDays(e.target.value)} className="w-16 border border-slate-300 rounded-lg px-2 py-1.5 text-xs font-bold text-center bg-white" />
                  <span className="text-xs text-slate-500">días</span>
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t pt-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-black uppercase text-slate-500">Medidas de Zunchos a Despachar</span>
                <button type="button" onClick={() => setNoteForm({ ...noteForm, items: [...noteForm.items, { itemId: data.inventory[0]?.id || 'z1', qty: '', price: data.inventory[0]?.price || 0 }] })} className="text-xs font-bold text-amber-600 hover:underline">+ Agregar otra medida</button>
              </div>
              {noteForm.items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select value={it.itemId} onChange={(e) => handleNoteItemChange(idx, 'itemId', e.target.value)} className="col-span-5 border border-slate-300 rounded-lg px-2 py-2 text-xs font-semibold bg-white">
                    {data.inventory.map((inv) => <option key={inv.id} value={inv.id}>{inv.code} ({inv.measure}) — Disp: {inv.stock}</option>)}
                  </select>
                  <input type="number" min="1" placeholder="0" value={it.qty} onChange={(e) => handleNoteItemChange(idx, 'qty', e.target.value)} className="col-span-3 border border-slate-300 rounded-lg px-2 py-2 text-xs text-right font-bold" />
                  <input type="number" step="0.01" min="0" value={it.price} onChange={(e) => handleNoteItemChange(idx, 'price', e.target.value)} className="col-span-3 border border-slate-300 rounded-lg px-2 py-2 text-xs text-right" />
                  <button type="button" disabled={noteForm.items.length === 1} onClick={() => setNoteForm({ ...noteForm, items: noteForm.items.filter((_, i) => i !== idx) })} className="col-span-1 text-rose-500 disabled:text-slate-300 flex justify-center"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
              <div className="flex justify-end items-center pt-2 text-sm font-black text-slate-900">
                Total estimado: <span className="ml-2 text-lg text-amber-600">{formatMoney(noteForm.items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.price) || 0), 0))}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button type="button" onClick={handleOpenPreview} className="flex-1 bg-white hover:bg-slate-50 text-slate-900 border-2 border-slate-900 font-black py-3 rounded-xl flex items-center justify-center gap-2 text-sm"><Eye className="w-4 h-4" /> Vista Previa antes de emitir</button>
              <button type="submit" className="flex-1 bg-slate-900 hover:bg-slate-800 text-amber-400 font-black py-3 rounded-xl text-sm">Emitir Nota y Descontar Inventario</button>
            </div>
          </form>
        </div>
      )}

      {previewDraftNote && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-sm z-[60] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-200 rounded-2xl max-w-4xl w-full p-4 md:p-6 shadow-2xl my-6 space-y-4">
            <div className="flex items-center justify-between bg-slate-900 text-white px-4 py-3 rounded-xl">
              <div className="flex items-center gap-2"><Eye className="w-5 h-5 text-amber-400" /><span className="font-black text-sm">Vista Previa — Formato Carta (No emitida aún)</span></div>
              <button onClick={() => setPreviewDraftNote(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="bg-white text-slate-900 p-6 md:p-10 rounded-xl shadow-md border border-slate-300">
              <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4 mb-6">
                <div><h1 className="text-3xl font-black tracking-tight text-slate-900">EL PILAR</h1><p className="text-sm font-semibold text-amber-600 uppercase tracking-widest">Fábrica de Zunchos</p></div>
                <div className="text-right"><p className="text-xs uppercase font-bold text-slate-500">Nota de Entrega</p><p className="text-2xl font-black text-slate-900">{previewDraftNote.number}</p><p className="text-xs text-slate-600">Emisión: {previewDraftNote.date}</p><p className="text-xs font-bold text-amber-700">Vence: {previewDraftNote.dueDate}</p></div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <button type="button" onClick={() => setPreviewDraftNote(null)} className="flex-1 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold py-3 rounded-xl text-sm">Volver a editar</button>
                <button type="button" onClick={() => commitDeliveryNote(previewDraftNote)} className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black py-3 rounded-xl text-sm flex items-center justify-center gap-2 shadow-lg"><CheckCircle2 className="w-4 h-4" /> Confirmar y emitir nota</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {issuedSuccessNote && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h3 className="text-xl font-black text-slate-900">¡Nota {issuedSuccessNote.number} Emitida!</h3>
            <p className="text-sm text-slate-600">Inventario descontado para <strong>{issuedSuccessNote.clientName}</strong> por <strong>{formatMoney(issuedSuccessNote.total)}</strong>.</p>
            <div className="flex flex-col gap-2">
              <button onClick={() => { const n = issuedSuccessNote; setIssuedSuccessNote(null); triggerPrintNote(n); }} className="w-full bg-slate-900 text-amber-400 font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 text-sm"><Printer className="w-4 h-4" /> Imprimir Formato Carta</button>
              <button onClick={() => { sendOverdueWhatsApp(issuedSuccessNote); setIssuedSuccessNote(null); }} className="w-full bg-green-500 text-white font-bold py-2.5 rounded-xl flex items-center justify-center gap-2 text-sm"><Share2 className="w-4 h-4" /> Enviar por WhatsApp</button>
              <button onClick={() => setIssuedSuccessNote(null)} className="w-full border border-slate-300 text-slate-700 font-bold py-2 rounded-xl text-sm">Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {showQuoteModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={saveQuote} className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl my-8">
            <div className="flex justify-between items-center"><h3 className="text-lg font-black">Nuevo Presupuesto</h3><button type="button" onClick={() => setShowQuoteModal(false)}><X className="w-5 h-5" /></button></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input type="text" list="el-pilar-clients" placeholder="Nombre del cliente" value={quoteForm.clientName} onChange={(e) => handleQuoteClientNameChange(e.target.value)} className="border border-slate-300 rounded-xl px-3 py-2 text-sm" required />
              <input type="text" placeholder="RIF del cliente" value={quoteForm.clientRif} onChange={(e) => setQuoteForm({ ...quoteForm, clientRif: e.target.value.toUpperCase() })} className="border border-slate-300 rounded-xl px-3 py-2 text-sm uppercase font-mono" />
              <input type="text" placeholder="Teléfono WhatsApp" value={quoteForm.clientPhone} onChange={(e) => setQuoteForm({ ...quoteForm, clientPhone: e.target.value })} className="border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <input type="text" placeholder="Zona / Dirección" value={quoteForm.zone} onChange={(e) => setQuoteForm({ ...quoteForm, zone: e.target.value })} className="border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <input type="date" value={quoteForm.date} onChange={(e) => setQuoteForm({ ...quoteForm, date: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <input type="text" placeholder="Ej. 7 días" value={quoteForm.validity} onChange={(e) => setQuoteForm({ ...quoteForm, validity: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="w-full bg-slate-900 hover:bg-slate-800 text-amber-400 font-black py-3 rounded-xl text-sm">Guardar Presupuesto</button>
          </form>
        </div>
      )}

      {showClientModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveManualClient} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center"><h3 className="text-lg font-black">Registrar Cliente</h3><button type="button" onClick={() => setShowClientModal(false)}><X className="w-5 h-5" /></button></div>
            <input type="text" placeholder="Nombre o Razón Social" value={clientForm.name} onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" required />
            <input type="text" placeholder="RIF" value={clientForm.rif} onChange={(e) => setClientForm({ ...clientForm, rif: e.target.value.toUpperCase() })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-mono uppercase" />
            <input type="text" placeholder="Teléfono WhatsApp" value={clientForm.phone} onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
            <input type="text" placeholder="Zona / Dirección" value={clientForm.zone} onChange={(e) => setClientForm({ ...clientForm, zone: e.target.value })} className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm" />
            <button type="submit" className="w-full bg-slate-900 text-amber-400 font-black py-3 rounded-xl">Guardar Cliente</button>
          </form>
        </div>
      )}

      {viewDigitalNote && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-sm z-[60] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-200 rounded-2xl max-w-4xl w-full p-4 md:p-6 shadow-2xl my-6 space-y-4">
            <div className="flex items-center justify-between bg-slate-900 text-white px-4 py-3 rounded-xl">
              <div className="flex items-center gap-2"><FileText className="w-5 h-5 text-amber-400" /><span className="font-black text-sm">Nota Digital — {viewDigitalNote.number}</span></div>
              <button onClick={() => setViewDigitalNote(null)}><X className="w-5 h-5" /></button>
            </div>
            <div className="bg-white text-slate-900 p-6 rounded-xl shadow-md border border-slate-300">
              <h2 className="text-xl font-black">{viewDigitalNote.clientName}</h2>
              <p className="text-sm text-slate-600">Total: <strong>{formatMoney(viewDigitalNote.total)}</strong> • Vence: {viewDigitalNote.dueDate}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => triggerPrintNote(viewDigitalNote)} className="flex-1 bg-slate-900 text-amber-400 font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2"><Printer className="w-4 h-4" /> Imprimir</button>
              <button type="button" onClick={() => sendOverdueWhatsApp(viewDigitalNote)} className="flex-1 bg-green-500 text-white font-bold py-3 rounded-xl text-sm flex items-center justify-center gap-2"><Share2 className="w-4 h-4" /> WhatsApp</button>
              <button type="button" onClick={() => setViewDigitalNote(null)} className="px-6 bg-white border border-slate-300 font-bold py-3 rounded-xl text-sm">Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {payModalNote && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-black">Registrar Cobro</h3>
            <p className="text-sm text-slate-600">Nota <strong>{payModalNote.number}</strong> de <strong>{payModalNote.clientName}</strong> por <strong>{formatMoney(payModalNote.total)}</strong>.</p>
            <div className="space-y-2">
              {ACCOUNTS.map((a) => (
                <button key={a.id} type="button" onClick={() => setPayAccount(a.id)} className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-bold ${payAccount === a.id ? 'bg-slate-900 text-amber-400 border-slate-900' : 'bg-slate-50 text-slate-700'}`}>{a.label}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={() => setPayModalNote(null)} className="flex-1 py-2.5 rounded-xl border font-bold text-sm">Cancelar</button>
              <button onClick={confirmMarkAsPaid} className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm">Confirmar Pago</button>
            </div>
          </div>
        </div>
      )}

      {photoPreview && (
        <div className="fixed inset-0 bg-slate-950/90 z-50 flex items-center justify-center p-4" onClick={() => setPhotoPreview(null)}>
          <img src={photoPreview} alt="Nota firmada" className="max-w-full max-h-[85vh] rounded-xl shadow-2xl" />
        </div>
      )}

      {showAiDrawer && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2"><Sparkles className="w-5 h-5 text-amber-400" /><div><h3 className="font-black text-sm">Asistente Gemini — El Pilar</h3><p className="text-[11px] text-slate-300">Conectado a tus saldos, notas y cierre</p></div></div>
              <button onClick={() => setShowAiDrawer(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50">
              {aiMessages.map((m, i) => (
                <div key={i} className={`p-3 rounded-2xl text-sm max-w-[90%] whitespace-pre-wrap ${m.role === 'user' ? 'bg-slate-900 text-white ml-auto rounded-br-none' : 'bg-white border border-slate-200 text-slate-800 mr-auto rounded-bl-none shadow-sm'}`}>{m.text}</div>
              ))}
              {aiLoading && <div className="text-xs text-slate-500 animate-pulse px-2">Analizando datos de El Pilar...</div>}
              <div ref={aiEndRef} />
            </div>
            <form onSubmit={sendAiPrompt} className="p-3 border-t bg-white flex gap-2">
              <input type="text" placeholder="Ej. ¿Cuánto tengo en divisas?" value={aiInput} onChange={(e) => setAiInput(e.target.value)} className="flex-1 border border-slate-300 rounded-xl px-3 py-2 text-sm" />
              <button type="submit" disabled={aiLoading} className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3.5 py-2 rounded-xl"><Send className="w-4 h-4" /></button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
