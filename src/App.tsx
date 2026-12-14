import { useEffect, useMemo, useState } from 'react';
import { Search, MapPin, Heart, ShoppingBag, Menu, ArrowLeft, SlidersHorizontal, ShieldCheck, Store, Plus, ChevronDown, LayoutGrid, UserRound, Bell, X, Package, CheckCircle2, Shield, ClipboardList, LogOut } from 'lucide-react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { categories, products, type Product } from './data';
import { supabase, isSupabaseConfigured } from './lib/supabase';

const ADMIN_WHATSAPP = '22244246848';
const SELLER_JOIN_FEE = '500 أوقية جديدة';
// Phone accounts use a deterministic internal email alias so Supabase Email Auth works without SMS/Twilio.
const phoneLoginEmail = (phone: string) => `${phone.replace(/\D/g, '')}@phone.bii3-wchri.invalid`;
const formatPrice = (value: number) => new Intl.NumberFormat('ar-MR').format(value) + ' أوقية';
const orderStatusText = (status: string) => (({ pending: 'بانتظار المتجر', accepted: 'تم قبول الطلب', rejected: 'تم رفض الطلب', preparing: 'قيد التجهيز', shipped: 'تم الشحن', completed: 'مكتمل', cancelled: 'ملغي' } as Record<string, string>)[status] ?? status);
type ProductListing = Product & { db_id?: string; store_id?: string };
type Panel = 'account' | 'notifications' | 'seller' | 'seller-dashboard' | 'buyer-orders' | 'favorites' | 'product' | 'stores' | 'store-detail' | 'how' | 'admin' | null;

export default function App() {
  const [activeCategory, setActiveCategory] = useState('الكل');
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState<number[]>([]);
  const [activeNav, setActiveNav] = useState('الرئيسية');
  const [showAll, setShowAll] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [selectedProduct, setSelectedProduct] = useState<ProductListing | null>(null);
  const [notice, setNotice] = useState('');
  const [sellerSent, setSellerSent] = useState(false);
  const [sellerIntent, setSellerIntent] = useState(false);
  const [onboardingRole, setOnboardingRole] = useState<'customer' | 'seller' | null>(null);
  const [purchaseIntent, setPurchaseIntent] = useState(false);
  const [buyerRecipientName, setBuyerRecipientName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerCity, setBuyerCity] = useState('');
  const [buyerDetails, setBuyerDetails] = useState('');
  const [buyerNote, setBuyerNote] = useState('');
  const [sellerPhone, setSellerPhone] = useState('');
  const [publicStores, setPublicStores] = useState<any[]>([]);
  const [selectedStore, setSelectedStore] = useState<any | null>(null);
  const [storeQuery, setStoreQuery] = useState('');
  const [sellerStoreName, setSellerStoreName] = useState('');
  const [sellerCity, setSellerCity] = useState('');
  const [sellerDescription, setSellerDescription] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'forgot' | 'recovery'>('login');
  const [recoveryConfirmPassword, setRecoveryConfirmPassword] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [legacyEmailMode, setLegacyEmailMode] = useState(false);
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [profileAvatarUrl, setProfileAvatarUrl] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [dbStatus, setDbStatus] = useState('جارٍ فحص اتصال قاعدة البيانات...');
  const [userRole, setUserRole] = useState('customer');
  const [sellerApplications, setSellerApplications] = useState<any[]>([]);
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [adminStores, setAdminStores] = useState<any[]>([]);
  const [adminOrders, setAdminOrders] = useState<any[]>([]);
  const [sellerStore, setSellerStore] = useState<any | null>(null);
  const [sellerProducts, setSellerProducts] = useState<any[]>([]);
  const [sellerOrders, setSellerOrders] = useState<any[]>([]);
  const [buyerOrders, setBuyerOrders] = useState<any[]>([]);
  const [newProductTitle, setNewProductTitle] = useState('');
  const [newProductPrice, setNewProductPrice] = useState('');
  const [newProductCity, setNewProductCity] = useState('');
  const [newProductStock, setNewProductStock] = useState('1');
  const [newProductDescription, setNewProductDescription] = useState('');
  const [newProductImageUrl, setNewProductImageUrl] = useState('');
  const [newProductImageFile, setNewProductImageFile] = useState<File | null>(null);
  const [dbProducts, setDbProducts] = useState<ProductListing[]>([]);

  useEffect(() => {
    if (!supabase) {
      setDbStatus('إعداد Supabase غير متوفر داخل التطبيق.');
      return;
    }

    const authClient = supabase;
    if (!authClient) return;
    let active = true;
    const handledRecoveryLinks = new Set<string>();
    let appUrlListener: { remove: () => Promise<void> } | undefined;
    const handleNativeRecoveryLink = async (url: string) => {
      if (!url.startsWith('mr.bii3wchri.app://auth/reset') || handledRecoveryLinks.has(url)) return;
      handledRecoveryLinks.add(url);
      let recoveryError: { message: string } | null = null;
      try {
        const parsedUrl = new URL(url);
        const query = parsedUrl.searchParams;
        const hash = new URLSearchParams(parsedUrl.hash.replace(/^#/, ''));
        const linkError = query.get('error_description') || hash.get('error_description');
        if (linkError) {
          recoveryError = { message: linkError };
        } else {
          const code = query.get('code') || hash.get('code');
          const tokenHash = query.get('token_hash') || hash.get('token_hash');
          const accessToken = query.get('access_token') || hash.get('access_token');
          const refreshToken = query.get('refresh_token') || hash.get('refresh_token');
          if (code) {
            const { error } = await authClient.auth.exchangeCodeForSession(code);
            recoveryError = error;
          } else if (tokenHash) {
            const { error } = await authClient.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
            recoveryError = error;
          } else if (accessToken && refreshToken) {
            const { error } = await authClient.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
            recoveryError = error;
          } else {
            recoveryError = { message: 'رابط الاستعادة لا يحتوي على رمز صالح.' };
          }
        }
      } catch (error) {
        recoveryError = { message: error instanceof Error ? error.message : 'تعذر قراءة رابط الاستعادة.' };
      }
      if (!active) return;
      if (recoveryError) {
        showNotice('تعذر التحقق من رابط الاستعادة. اطلب رسالة جديدة وافتح أحدث رابط فيها.');
        return;
      }
      setAuthMode('recovery');
      setAuthPassword('');
      setRecoveryConfirmPassword('');
      setPanel('account');
    };
    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.addListener('appUrlOpen', ({ url }) => {
        void handleNativeRecoveryLink(url);
      }).then((listener) => {
        if (active) appUrlListener = listener;
        else void listener.remove();
      }).catch(() => {
        if (active) showNotice('تعذر تهيئة فتح روابط استعادة كلمة المرور داخل التطبيق.');
      });
      void CapacitorApp.getLaunchUrl().then((launch) => {
        if (launch?.url) void handleNativeRecoveryLink(launch.url);
      }).catch(() => undefined);
    }
    supabase.from('stores').select('id,name,city,description,logo_url').eq('status', 'active').order('created_at', { ascending: false }).then(({ data, error }) => {
      if (!active || error) return;
      setPublicStores(data ?? []);
    });
    supabase.from('products').select('id,store_id,title,price_mru,city,condition,image_urls,categories(name_ar)').eq('status', 'active').then(({ data, error }) => {
      if (!active || error) return;
      const live = (data ?? []).map((p: any, index: number) => ({ id: 100000 + index, db_id: p.id, store_id: p.store_id, title: p.title, category: p.categories?.name_ar ?? 'منتجات متنوعة', price: Number(p.price_mru), city: p.city, condition: p.condition === 'new' ? 'جديد' : p.condition === 'used' ? 'مستعمل' : 'مجدد', image: p.image_urls?.[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900&q=80' }));
      setDbProducts(live);
    });
    void (async () => {
      try {
        const { error } = await supabase.from('categories').select('id').limit(1);
        if (!active) return;
        setDbStatus(error ? `تعذر الوصول إلى قاعدة البيانات: ${error.message}` : 'اتصال قاعدة البيانات يعمل بنجاح.');
      } catch (error: unknown) {
        if (!active) return;
        setDbStatus(`فشل الاتصال: ${error instanceof Error ? error.message : 'خطأ غير معروف'}`);
      }
    })();

    const loadProfile = async (userId: string | undefined) => {
      if (!userId) { setUserRole('customer'); return; }
      const { data } = await supabase!.from('profiles').select('role,avatar_url,phone').eq('id', userId).maybeSingle();
      const role = data?.role ?? 'customer';
      if (active) {
        setProfileAvatarUrl(data?.avatar_url ?? '');
        setUserEmail(data?.phone ?? '');
      }
      if (active) {
        setUserRole(role);
        if (role === 'platform_admin') setPanel('admin');
        else if (role === 'store_admin') setPanel('seller-dashboard');
        else if (panel === 'admin' || panel === 'seller-dashboard') setPanel(null);
      }
      return role;
    };
    supabase.auth.getSession().then(({ data }) => {
      if (active) setUserEmail(data.session?.user.phone ?? data.session?.user.email ?? '');
      loadProfile(data.session?.user.id);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setUserEmail(session?.user.phone ?? session?.user.email ?? '');
      loadProfile(session?.user.id);
      if (event === 'PASSWORD_RECOVERY') {
        setAuthMode('recovery');
        setAuthPassword('');
        setRecoveryConfirmPassword('');
        setPanel('account');
      }
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleAuth = async () => {
    if (!isSupabaseConfigured || !supabase) {
      showNotice('إعداد الاتصال غير موجود. أضف متغيرات Supabase في إعدادات المشروع ثم أعد تشغيله.');
      return;
    }
    const normalizedPhone = authPhone.trim().replace(/[\s()-]/g, '').replace(/^00/, '+').replace(/^222/, '+222');
    if (!legacyEmailMode && (!/^\+\d{8,15}$/.test(normalizedPhone) || !authPassword)) {
      showNotice('أدخل رقم هاتف صحيحًا مع مفتاح الدولة. لموريتانيا استخدم +222 متبوعًا بثمانية أرقام.');
      return;
    }
    if (legacyEmailMode && (!authEmail.trim() || !authPassword)) {
      showNotice('أدخل البريد الإلكتروني وكلمة المرور.');
      return;
    }
    if (authMode === 'signup' && onboardingRole === 'seller' && (!sellerStoreName.trim() || !sellerCity || !sellerDescription.trim())) {
      showNotice('أكمل اسم المتجر والمدينة ووصف النشاط قبل إنشاء حساب البائع.');
      return;
    }
    if (authMode === 'signup' && authPassword.length < 6) {
      showNotice('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
      return;
    }
    setAuthBusy(true);
    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: phoneLoginEmail(normalizedPhone),
          password: authPassword,
          options: { data: { full_name: authName.trim(), display_name: authName.trim(), phone: normalizedPhone } },
        });
        if (error) throw error;
        if (data.session) {
          setSellerIntent(false);
          setPurchaseIntent(false);
          if (onboardingRole === 'seller') {
            setPanel('seller');
            await submitSellerApplication();
          } else {
            setPanel(purchaseIntent ? 'product' : null);
            showNotice('تم إنشاء الحساب وتسجيل الدخول بنجاح.');
          }
          setOnboardingRole(null);
        } else {
          showNotice('تم إنشاء الحساب، لكن تسجيل الدخول الفوري غير مفعّل بعد. عطّل تأكيد البريد الإلكتروني في إعدادات Supabase Auth، مع إبقاء Email Provider مفعّلًا.');
          setAuthMode('login');
        }
      } else {
        const { data: signedIn, error } = await supabase.auth.signInWithPassword(legacyEmailMode
          ? { email: authEmail.trim(), password: authPassword }
          : { email: phoneLoginEmail(normalizedPhone), password: authPassword });
        if (error) throw error;
        const { data: profile } = await supabase.from('profiles').select('role').eq('id', signedIn.user.id).maybeSingle();
        const role = profile?.role ?? 'customer';
        if (legacyEmailMode && role !== 'platform_admin') {
          await supabase.auth.signOut();
          throw new Error('هذا المسار مخصص لحساب إدارة المنصة. استخدم رقم الهاتف للدخول كمشتري أو بائع.');
        }
        setUserRole(role);
        if (role === 'platform_admin') {
          setPanel('admin');
          showNotice('تم تسجيل الدخول بنجاح.');
        } else if (role === 'store_admin') {
          setPanel('seller-dashboard');
          showNotice('تم تسجيل الدخول بنجاح.');
        } else if (onboardingRole === 'seller') {
          setPanel('seller');
          await submitSellerApplication();
        } else {
          setPanel(purchaseIntent ? 'product' : null);
          showNotice('تم تسجيل الدخول بنجاح.');
        }
        setSellerIntent(false);
        setPurchaseIntent(false);
        setOnboardingRole(null);
      }
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'تعذر إكمال العملية. حاول مرة أخرى.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!supabase || !isSupabaseConfigured) {
      showNotice('اتصال Supabase غير متوفر حاليًا.');
      return;
    }
    const email = authEmail.trim();
    if (!email) {
      showNotice('أدخل بريدك الإلكتروني أولًا.');
      return;
    }
    setAuthBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: Capacitor.isNativePlatform() ? 'mr.bii3wchri.app://auth/reset' : `${window.location.origin}/`,
      });
      if (error) throw error;
      showNotice('إذا كان البريد مرتبطًا بحساب، فستصلك رسالة لاستعادة كلمة المرور. افحص صندوق الوارد والرسائل غير المرغوب فيها.');
      setAuthMode('login');
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'تعذر إرسال رسالة الاستعادة. حاول مرة أخرى.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (!supabase) return;
    if (authPassword.length < 6) {
      showNotice('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.');
      return;
    }
    if (authPassword !== recoveryConfirmPassword) {
      showNotice('كلمتا المرور غير متطابقتين.');
      return;
    }
    setAuthBusy(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) throw new Error('انتهت جلسة الاستعادة. افتح رابط البريد مرة أخرى.');
      const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', authData.user.id).maybeSingle();
      if (profileError) throw profileError;
      if (profile?.role !== 'platform_admin') {
        await supabase.auth.signOut();
        throw new Error('رابط الاستعادة هذا مخصص لحساب مدير المنصة فقط.');
      }
      const { error } = await supabase.auth.updateUser({ password: authPassword });
      if (error) throw error;
      setAuthPassword('');
      setRecoveryConfirmPassword('');
      setUserRole('platform_admin');
      setAuthMode('login');
      setPanel('admin');
      showNotice('تم تغيير كلمة مرور المدير وتسجيل الدخول بنجاح.');
      void loadAdminOverview();
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'تعذر تحديث كلمة المرور. افتح رابط الاستعادة مرة أخرى.');
    } finally {
      setAuthBusy(false);
    }
  };

  const submitSellerApplication = async () => {
    if (!supabase) { showNotice('خدمة الحسابات غير متاحة حاليًا.'); return; }
    if (!sellerStoreName.trim() || !sellerCity || !sellerDescription.trim()) { showNotice('أكمل اسم المتجر والمدينة والوصف.'); return; }
    setAdminBusy(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) {
        setOnboardingRole('seller');
        setAuthMode('signup');
        setPanel('account');
        showNotice('اختر بيانات حسابك وأكمل بيانات متجرك في هذه الخطوة.');
        return;
      }
      const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', authData.user.id).maybeSingle();
      if (profileError) throw profileError;
      const currentRole = profile?.role ?? 'customer';
      if (currentRole !== 'customer') {
        showNotice(currentRole === 'store_admin' ? 'حسابك بائع معتمد بالفعل. افتح لوحة متجرك.' : 'لا يمكن إرسال طلب بائع من هذا الحساب.');
        return;
      }
      const { data: existing, error: existingError } = await supabase.from('seller_applications').select('id').eq('user_id', authData.user.id).eq('status', 'pending').maybeSingle();
      if (existingError) throw existingError;
      if (existing) {
        setSellerSent(true);
        showNotice('لديك طلب انضمام قيد المراجعة بالفعل.');
        return;
      }
      if (sellerPhone.trim()) {
        const { error: phoneError } = await supabase.from('profiles').update({ phone: sellerPhone.trim() }).eq('id', authData.user.id);
        if (phoneError) throw phoneError;
      }
      const { error } = await supabase.from('seller_applications').insert({
        user_id: authData.user.id,
        store_name: sellerStoreName.trim(),
        city: sellerCity,
        description: sellerDescription.trim(),
      });
      if (error) throw error;
      setSellerSent(true);
      showNotice('تم إرسال طلبك إلى إدارة المنصة بنجاح.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'تعذر إرسال الطلب.';
      showNotice(message.includes('seller_applications_one_pending_per_user') ? 'لديك طلب انضمام قيد المراجعة بالفعل.' : message);
    } finally { setAdminBusy(false); }
  };

  const loadAdminOverview = async () => {
    if (!supabase || userRole !== 'platform_admin') return;
    setAdminBusy(true);
    const [users, stores, orders] = await Promise.all([
      supabase.from('profiles').select('id,display_name,role,account_status,created_at').order('created_at', { ascending: false }).limit(100),
      supabase.from('stores').select('id,name,city,status,owner_id,created_at').order('created_at', { ascending: false }).limit(100),
      supabase.from('orders').select('id,buyer_id,store_id,status,total_mru,created_at').order('created_at', { ascending: false }).limit(100),
    ]);
    setAdminBusy(false);
    if (users.error || stores.error || orders.error) { showNotice('تعذر تحميل بعض بيانات لوحة الإدارة. تحقق من صلاحيات قاعدة البيانات.'); return; }
    setAdminUsers(users.data ?? []); setAdminStores(stores.data ?? []); setPublicStores((stores.data ?? []).filter((store: any) => store.status === 'active')); setAdminOrders(orders.data ?? []);
  };


  const loadSellerDashboard = async () => {
    if (!supabase || userRole !== 'store_admin') return;
    setAdminBusy(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) throw new Error('يرجى تسجيل الدخول مرة أخرى.');
      const { data: store, error: storeError } = await supabase.from('stores').select('id,name,city,description,status').eq('owner_id', authData.user.id).maybeSingle();
      if (storeError) throw storeError;
      if (!store) throw new Error('لم نعثر على متجر معتمد مرتبط بحسابك. تواصل مع إدارة المنصة.');
      setSellerStore(store);
      const [productsResult, ordersResult] = await Promise.all([
        supabase.from('products').select('id,title,price_mru,stock_quantity,status,city,description,created_at').eq('store_id', store.id).order('created_at', { ascending: false }),
        supabase.from('orders').select('id,status,total_mru,created_at,buyer_id,delivery_address,buyer_note').eq('store_id', store.id).order('created_at', { ascending: false }),
      ]);
      if (productsResult.error) throw productsResult.error; if (ordersResult.error) throw ordersResult.error;
      setSellerProducts(productsResult.data ?? []); setSellerOrders(ordersResult.data ?? []);
    } catch (error) { showNotice(error instanceof Error ? error.message : 'تعذر تحميل لوحة المتجر.'); }
    finally { setAdminBusy(false); }
  };

  const loadBuyerOrders = async () => {
    if (!supabase) return;
    setAdminBusy(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) throw new Error('سجّل الدخول لعرض طلباتك.');
      const { data: orders, error: ordersError } = await supabase
        .from('orders')
        .select('id,status,total_mru,created_at,delivery_address,buyer_note')
        .eq('buyer_id', authData.user.id)
        .order('created_at', { ascending: false });
      if (ordersError) throw ordersError;
      const orderIds = (orders ?? []).map((order) => order.id);
      let items: any[] = [];
      if (orderIds.length) {
        const { data, error } = await supabase
          .from('order_items')
          .select('order_id,product_title,quantity,unit_price_mru')
          .in('order_id', orderIds);
        if (error) throw error;
        items = data ?? [];
      }
      setBuyerOrders((orders ?? []).map((order) => ({
        ...order,
        items: items.filter((item) => item.order_id === order.id),
      })));
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'تعذر تحميل طلباتك.');
    } finally {
      setAdminBusy(false);
    }
  };

  const submitNewProduct = async () => {
    if (!supabase || !sellerStore) return;
    const price = Number(newProductPrice); const stock = Number(newProductStock);
    if (newProductTitle.trim().length < 2 || !Number.isFinite(price) || price <= 0 || !newProductCity || !Number.isInteger(stock) || stock < 0) { showNotice('أدخل اسم المنتج والسعر والمدينة والكمية بشكل صحيح.'); return; }
    if (newProductImageFile && (!['image/jpeg', 'image/png', 'image/webp'].includes(newProductImageFile.type) || newProductImageFile.size > 5 * 1024 * 1024)) {
      showNotice('اختر صورة JPG أو PNG أو WebP بحجم لا يتجاوز 5 ميغابايت.');
      return;
    }
    setAdminBusy(true);
    let uploadedPath: string | null = null;
    try {
      let imageUrls = newProductImageUrl.trim() ? [newProductImageUrl.trim()] : [];
      if (newProductImageFile) {
        const safeName = newProductImageFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = `${sellerStore.id}/${crypto.randomUUID()}-${safeName}`;
        const { data: uploaded, error: uploadError } = await supabase.storage.from('product-images').upload(storagePath, newProductImageFile, {
          cacheControl: '3600',
          upsert: false,
          contentType: newProductImageFile.type,
        });
        if (uploadError) throw uploadError;
        uploadedPath = uploaded.path;
        const { data: publicImage } = supabase.storage.from('product-images').getPublicUrl(uploaded.path);
        imageUrls = [publicImage.publicUrl];
      }
      const { error } = await supabase.from('products').insert({
        store_id: sellerStore.id,
        title: newProductTitle.trim(),
        description: newProductDescription.trim(),
        price_mru: price,
        stock_quantity: stock,
        condition: 'new',
        city: newProductCity,
        image_urls: imageUrls,
        status: 'active',
      });
      if (error) throw error;
      setNewProductTitle(''); setNewProductPrice(''); setNewProductStock('1'); setNewProductDescription(''); setNewProductImageUrl(''); setNewProductImageFile(null);
      showNotice('تم نشر المنتج في قاعدة البيانات بنجاح.');
      await loadSellerDashboard();
    } catch (error) {
      if (uploadedPath) await supabase.storage.from('product-images').remove([uploadedPath]);
      showNotice(error instanceof Error ? error.message : 'تعذر إضافة المنتج.');
      setAdminBusy(false);
    }
  };

  const updateSellerOrderStatus = async (orderId: string, status: string) => {
    if (!supabase || userRole !== 'store_admin') return;
    setAdminBusy(true); const { error } = await supabase.from('orders').update({ status }).eq('id', orderId); setAdminBusy(false);
    if (error) showNotice('تعذر تحديث الطلب: ' + error.message); else { showNotice('تم تحديث حالة الطلب.'); await loadSellerDashboard(); }
  };
  const loadSellerApplications = async () => {
    if (!supabase || userRole !== 'platform_admin') return;
    setAdminBusy(true);
    const { data, error } = await supabase.from('seller_applications').select('id,user_id,store_name,city,description,status,created_at,applicant:profiles!seller_applications_user_id_fkey(display_name,phone)').order('created_at', { ascending: false });
    setAdminBusy(false);
    if (error) showNotice('تعذر تحميل طلبات البائعين: ' + error.message);
    else setSellerApplications(data ?? []);
  };

  const reviewSellerApplication = async (application: any, decision: 'approved' | 'rejected') => {
    if (!supabase || userRole !== 'platform_admin') return;
    setAdminBusy(true);
    try {
      const { error } = await supabase.rpc('approve_seller_application', {
        p_application_id: application.id,
        p_approve: decision === 'approved',
        p_admin_note: null,
      });
      if (error) throw error;
      showNotice(decision === 'approved' ? 'تمت الموافقة وإنشاء المتجر ومنح صلاحية البائع.' : 'تم رفض طلب البائع.');
      await Promise.all([loadSellerApplications(), loadAdminOverview()]);
    } catch (error) { showNotice(error instanceof Error ? error.message : 'تعذرت مراجعة الطلب.'); }
    finally { setAdminBusy(false); }
  };

  const handlePurchase = async (product: ProductListing) => {
    if (!product.db_id || !product.store_id) { showNotice('هذا الإعلان تجريبي، والشراء متاح للمنتجات المنشورة من المتاجر المعتمدة فقط.'); return; }
    if (!supabase) { showNotice('خدمة الشراء غير متاحة حاليًا.'); return; }
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError) { showNotice(authError.message); return; }
    if (!authData.user) {
      setPurchaseIntent(true);
      setPanel('account');
      showNotice('سجّل الدخول أو أنشئ حسابًا، وسنعيدك إلى إتمام طلب الشراء.');
      return;
    }
    if (userRole !== 'customer') { showNotice('الشراء متاح من حساب المشتري العادي.'); return; }
    if (!buyerRecipientName.trim() || buyerRecipientName.trim().length < 2 || buyerPhone.trim().length < 6 || buyerCity.trim().length < 2 || buyerDetails.trim().length < 5) {
      showNotice('أكمل اسم المستلم ورقم الهاتف والمدينة وعنوان التوصيل بالتفصيل.');
      return;
    }
    setAdminBusy(true);
    try {
      const { data, error } = await supabase.rpc('place_order_with_address', {
        p_store_id: product.store_id,
        p_items: [{ product_id: product.db_id, quantity: 1 }],
        p_recipient_name: buyerRecipientName.trim(),
        p_phone: buyerPhone.trim(),
        p_city: buyerCity.trim(),
        p_details: buyerDetails.trim(),
        p_buyer_note: buyerNote.trim() || null,
      });
      if (error) throw error;
      setPanel(null);
      setBuyerNote('');
      showNotice('تم إرسال طلب الشراء إلى المتجر مع بيانات التوصيل. رقم الطلب: ' + data);
    } catch (error) { showNotice(error instanceof Error ? error.message : 'تعذر إرسال طلب الشراء.'); }
    finally { setAdminBusy(false); }
  };
  const handleProfilePhotoUpload = async (file?: File) => {
    if (!file || !supabase) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      showNotice('اختر صورة JPG أو PNG أو WebP بحجم لا يتجاوز 5 ميغابايت.');
      return;
    }
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user.id;
    if (!userId) { showNotice('سجّل الدخول أولاً لإضافة صورتك.'); return; }
    setAvatarBusy(true);
    try {
      const path = `${userId}/${crypto.randomUUID()}.webp`.replace(/\.webp$/, file.type === 'image/png' ? '.png' : file.type === 'image/jpeg' ? '.jpg' : '.webp');
      const { data: uploaded, error: uploadError } = await supabase.storage.from('profile-photos').upload(path, file, { upsert: false, contentType: file.type, cacheControl: '3600' });
      if (uploadError) throw uploadError;
      const { data: publicData } = supabase.storage.from('profile-photos').getPublicUrl(uploaded.path);
      const avatarUrl = publicData.publicUrl;
      const { error: profileError } = await supabase.from('profiles').update({ avatar_url: avatarUrl }).eq('id', userId);
      if (profileError) {
        await supabase.storage.from('profile-photos').remove([uploaded.path]);
        throw profileError;
      }
      setProfileAvatarUrl(avatarUrl);
      showNotice('تم تحديث صورتك الشخصية بنجاح.');
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'تعذر رفع الصورة الشخصية.');
    } finally { setAvatarBusy(false); }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) showNotice(error.message);
    else {
      setPanel(null);
      setUserRole('customer');
      setOnboardingRole(null);
      setSellerSent(false);
      showNotice('تم تسجيل الخروج.');
    }
  };

  const visibleProducts = useMemo(() => [...products, ...dbProducts].filter((product) => {
    const matchesCategory = activeCategory === 'الكل' || product.category === activeCategory;
    const matchesQuery = (product.title + ' ' + product.city + ' ' + product.category).toLowerCase().includes(query.trim().toLowerCase());
    return matchesCategory && matchesQuery;
  }), [activeCategory, query, dbProducts]);

  const openStore = (store: any) => { setSelectedStore(store); setPanel('store-detail'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const selectedStoreProducts = useMemo(() => selectedStore ? dbProducts.filter((product) => product.store_id === selectedStore.id) : [], [selectedStore, dbProducts]);
  const selectedStoreCategories = useMemo(() => [...new Set(selectedStoreProducts.map((product) => product.category))], [selectedStoreProducts]);
  const toggleFavorite = (id: number) => setFavorites((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const openProduct = (product: ProductListing) => { setSelectedProduct(product); setPanel('product'); };
  const showNotice = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 3200); };
  const goHome = () => { setPanel(null); setActiveNav('الرئيسية'); setActiveCategory('الكل'); setQuery(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const navAction = (item: string) => {
    setActiveNav(item);
    if (item === 'الرئيسية') goHome();
    if (item === 'الأقسام') { setPanel(null); document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth' }); }
    if (item === 'المتاجر') setPanel('stores');
    if (item === 'كيف نعمل') setPanel('how');
  };

  useEffect(() => {
    if (panel === 'admin' && userRole === 'platform_admin') {
      void Promise.all([loadSellerApplications(), loadAdminOverview()]);
    }
    if (panel === 'seller-dashboard' && userRole === 'store_admin') {
      void loadSellerDashboard();
    }
  }, [panel, userRole]);

  return (
    <div className="app-shell">
      <div className="top-strip"><div className="container strip-inner"><span>منصة البيع والشراء الأولى في موريتانيا</span><span className="strip-note"><ShieldCheck size={14}/> تسوّق بثقة وأمان</span></div></div>
      <header className="header">
        <div className="container header-inner">
          <button className="brand brand-button" onClick={goHome}><span className="brand-mark"><ShoppingBag size={24}/></span><span><strong>بيع وشري</strong><small>Bii3 w Chri</small></span></button>
          <nav className="desktop-nav" aria-label="التنقل الرئيسي">
            {['الرئيسية', 'الأقسام', 'المتاجر', 'كيف نعمل'].map((item) => <button key={item} className={activeNav === item ? 'nav-link active' : 'nav-link'} onClick={() => navAction(item)}>{item}</button>)}
          </nav>
          <div className="header-actions"><button className="icon-button" aria-label="الإشعارات" onClick={() => setPanel('notifications')}><Bell size={19}/></button><button className="account-button" onClick={() => { setOnboardingRole(null); setAuthMode('login'); setPanel('account'); }}><UserRound size={17}/> حسابي</button><button className="sell-button" onClick={() => { setSellerSent(false); setOnboardingRole('seller'); setAuthMode(userEmail ? 'login' : 'signup'); setPanel(userEmail ? (userRole === 'platform_admin' ? 'admin' : userRole === 'store_admin' ? 'seller-dashboard' : 'seller') : 'account'); }}><Plus size={18}/> أضف إعلانك</button></div>
          <button className="mobile-menu" aria-label="فتح الحساب" onClick={() => { setOnboardingRole(null); setAuthMode('login'); setPanel('account'); }}><Menu/></button>
        </div>
      </header>

      <main>
        <section className="hero"><div className="container hero-grid"><div className="hero-copy">
          <span className="eyebrow"><span className="eyebrow-dot"/> سوقك أقرب إليك</span>
          <h1>كل ما تبحث عنه،<br/><em>في مكان واحد.</em></h1>
          <p>اكتشف منتجات مميزة من بائعين في موريتانيا، أو اعرض منتجاتك للبيع بكل سهولة.</p>
          <div className="hero-search"><Search size={21}/><input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })} placeholder="ماذا تبحث عنه اليوم؟" aria-label="ابحث عن منتج"/><button onClick={() => document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })}>ابحث الآن <ArrowLeft size={17}/></button></div>
          <div className="hero-meta"><span><ShieldCheck size={16}/> تجربة تسوق موثوقة</span><span><MapPin size={16}/> جميع مدن موريتانيا</span></div><div className="hero-meta"><button className="sell-button large" onClick={() => { setOnboardingRole('customer'); setAuthMode('signup'); setPanel('account'); }}>التسجيل كمستخدم عادي</button><button className="outline-button" onClick={() => { setSellerSent(false); setOnboardingRole('seller'); setAuthMode('signup'); setPanel(userEmail ? (userRole === 'platform_admin' ? 'admin' : userRole === 'store_admin' ? 'seller-dashboard' : 'seller') : 'account'); }}>التسجيل كبائع</button></div>
        </div><div className="hero-art"><div className="hero-image-wrap"><img src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&q=90" alt="متجر عصري"/></div><div className="floating-card floating-top"><span className="floating-icon"><Store size={19}/></span><span><b>متاجر محلية</b><small>اكتشف بائعين بالقرب منك</small></span></div><div className="floating-card floating-bottom"><span className="rating-stars">★ ★ ★ ★ ★</span><b>تسوّق بثقة</b><small>تجربة أسهل للجميع</small></div><div className="hero-orbit"/></div></div></section>

        <section className="trust-row"><div className="container trust-grid"><div><span className="trust-icon"><ShieldCheck/></span><span><b>تسوّق بثقة</b><small>متابعة واضحة للطلبات</small></span></div><div><span className="trust-icon"><Store/></span><span><b>بائعون معتمدون</b><small>متاجر بعد مراجعة الطلب</small></span></div><div><span className="trust-icon"><MapPin/></span><span><b>من كل موريتانيا</b><small>منتجات من مدن متعددة</small></span></div></div></section>

        <section className="section container" id="categories"><div className="section-heading"><div><span className="section-kicker">تصفّح كما تحب</span><h2>تسوّق حسب القسم</h2></div><button className="text-link" onClick={() => { setActiveCategory('الكل'); document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' }); }}>عرض كل الأقسام <ArrowLeft size={16}/></button></div>
          <div className="category-grid">{categories.map((category) => <button key={category.name} onClick={() => { setActiveCategory(category.name); document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' }); }} className={activeCategory === category.name ? 'category-card selected' : 'category-card'}><span className="category-symbol">{category.icon}</span><b>{category.name}</b><ArrowLeft size={15}/></button>)}</div>
        </section>

        <section className="section store-discovery container" id="stores">
          <div className="section-heading"><div><span className="section-kicker">تسوّق من مصدر موثوق</span><h2>اكتشف المتاجر المحلية</h2><p className="section-subtitle">تعرّف على المتاجر المعتمدة وأصحاب الأنشطة التجارية في موريتانيا.</p></div><button className="text-link" onClick={() => setPanel('stores')}>كل المتاجر <ArrowLeft size={16}/></button></div>
          {publicStores.length ? <div className="store-grid">{publicStores.slice(0,4).map((store) => <article className="store-card" key={store.id}><div className="store-card-mark"><Store size={24}/></div><div className="store-card-copy"><span className="verified-store"><ShieldCheck size={13}/> متجر معتمد</span><h3>{store.name}</h3><p><MapPin size={13}/>{store.city || 'موريتانيا'}</p><small>{store.description || 'متجر محلي على منصة بيع وشري.'}</small></div><button className="store-card-link" onClick={() => openStore(store)}>عرض المتجر <ArrowLeft size={15}/></button></article>)}</div> : <div className="store-discovery-empty"><Store size={22}/><span><b>المتاجر المعتمدة قريبًا</b><small>ستظهر هنا المتاجر التي راجعتها الإدارة ووافقت عليها.</small></span><button className="outline-button" onClick={() => setPanel('stores')}>استكشف المتاجر</button></div>}
        </section>
        <section className="section products-section" id="products"><div className="container"><div className="section-heading"><div><span className="section-kicker">مختارة بعناية</span><h2>اكتشف المنتجات</h2><p className="section-subtitle">أحدث الإعلانات والمنتجات المتاحة في السوق</p></div><button className="filter-button" onClick={() => { setActiveCategory('الكل'); setQuery(''); setShowAll(false); }}><SlidersHorizontal size={17}/> إعادة ضبط</button></div>
          <div className="filter-line"><div className="chips">{categories.slice(0, 5).map((category) => <button key={category.name} onClick={() => setActiveCategory(category.name)} className={activeCategory === category.name ? 'chip active' : 'chip'}>{category.name}</button>)}</div><span className="results-count">{visibleProducts.length} منتجات</span></div>
          {visibleProducts.length ? <div className="product-grid">{(showAll ? visibleProducts : visibleProducts.slice(0, 8)).map((product) => <article className="product-card" key={product.id}><button className="product-open" onClick={() => openProduct(product)} aria-label={'تفاصيل ' + product.title}><div className="product-image"><img src={product.image} alt={product.title} loading="lazy"/>{product.featured && <span className="product-tag">مميز</span>}</div><div className="product-info"><span className="product-category">{product.category}</span><h3>{product.title}</h3><strong className="product-price">{formatPrice(product.price)}</strong><div className="product-meta"><span><MapPin size={14}/>{product.city}</span><span>{product.condition}</span></div></div></button><button className={favorites.includes(product.id) ? 'favorite-button saved' : 'favorite-button'} aria-label="أضف للمفضلة" onClick={() => toggleFavorite(product.id)}><Heart size={18} fill={favorites.includes(product.id) ? 'currentColor' : 'none'}/></button></article>)}</div> : <div className="empty-state"><Search size={28}/><b>لم نعثر على منتجات مطابقة</b><span>جرّب كلمة بحث أو قسمًا آخر.</span><button onClick={() => { setQuery(''); setActiveCategory('الكل'); }}>عرض جميع المنتجات</button></div>}
          {visibleProducts.length > 8 && <div className="center-action"><button className="outline-button" onClick={() => setShowAll(!showAll)}>{showAll ? 'عرض أقل' : 'عرض المزيد'} <ChevronDown size={16}/></button></div>}
        </div></section>

        <section className="seller-banner container"><div className="seller-copy"><span className="section-kicker">لديك ما تريد بيعه؟</span><h2>حوّل منتجاتك إلى فرص جديدة.</h2><p>قدّم طلب الانضمام كبائع، وبعد الموافقة يمكنك إنشاء متجرك وإدارة منتجاتك وطلباتك.</p><button className="sell-button large" onClick={() => { setSellerSent(false); setOnboardingRole('seller'); setAuthMode(userEmail ? 'login' : 'signup'); setPanel(userEmail ? (userRole === 'platform_admin' ? 'admin' : userRole === 'store_admin' ? 'seller-dashboard' : 'seller') : 'account'); }}><Plus size={18}/> ابدأ البيع معنا</button></div><div className="seller-visual"><div className="seller-circle"><Store size={74}/></div><span className="seller-spark">✦</span></div></section>
      </main>

      <footer className="footer"><div className="container footer-inner"><div className="brand footer-brand"><span className="brand-mark"><ShoppingBag size={22}/></span><span><strong>بيع وشري</strong><small>Bii3 w Chri</small></span></div><p>بيع بسهولة، واشترِ بثقة.</p><span>© 2026 بيع وشري. جميع الحقوق محفوظة.</span></div></footer>
      <nav className="mobile-bottom"><button className={activeNav === 'الرئيسية' ? 'active' : ''} onClick={goHome}><LayoutGrid size={19}/>الرئيسية</button><button onClick={() => navAction('الأقسام')}><Menu size={19}/>الأقسام</button><button onClick={() => setPanel('favorites')}><Heart size={19}/>المفضلة ({favorites.length})</button><button onClick={() => setPanel('account')}><UserRound size={19}/>حسابي</button></nav>

      {notice && <div className="toast" role="status"><CheckCircle2 size={18}/>{notice}</div>}
      {panel && <div className="modal-backdrop"><section className={`app-modal app-page app-page-${panel}`} role="dialog" aria-modal="true"><button className="modal-close" aria-label="رجوع" onClick={() => { if (panel === 'store-detail') setPanel('stores'); else if (panel === 'product') setPanel(selectedStore ? 'store-detail' : null); else setPanel(null); }}><ArrowLeft size={20}/></button>
        {panel === 'account' && <><span className="modal-icon"><UserRound/></span><h2>حسابك في بيع وشري</h2>{userEmail && <div className="profile-photo-panel"><div className="profile-photo-preview">{profileAvatarUrl ? <img src={profileAvatarUrl} alt="صورتك الشخصية"/> : <UserRound size={28}/>}</div><div className="profile-photo-copy"><b>صورتك الشخصية</b><small>أضف صورة ليتمكن الآخرون من التعرف على ملفك. هذا الخيار اختياري.</small><label className="profile-photo-button">{avatarBusy ? 'جارٍ رفع الصورة...' : profileAvatarUrl ? 'تغيير الصورة' : 'إضافة صورة'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={avatarBusy} onChange={(event) => { const file = event.target.files?.[0]; void handleProfilePhotoUpload(file); event.currentTarget.value = ''; }}/></label></div></div>}{authMode === 'recovery' ? <><p>اختر كلمة مرور جديدة لحسابك.</p><label>كلمة المرور الجديدة<input className="modal-input" type="password" autoComplete="new-password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} placeholder="6 أحرف على الأقل"/></label><label>تأكيد كلمة المرور<input className="modal-input" type="password" autoComplete="new-password" value={recoveryConfirmPassword} onChange={(event) => setRecoveryConfirmPassword(event.target.value)} placeholder="أعد كتابة كلمة المرور"/></label><button className="modal-primary" disabled={authBusy} onClick={handleUpdatePassword}>{authBusy ? 'جارٍ الحفظ...' : 'حفظ كلمة المرور الجديدة'}</button></> : authMode === 'forgot' ? <><p>أدخل البريد الإلكتروني المرتبط بحسابك، وسنرسل لك رابطًا لإعادة تعيين كلمة المرور.</p><label>البريد الإلكتروني<input className="modal-input" type="email" autoComplete="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="name@example.com"/></label><button className="modal-primary" disabled={authBusy} onClick={handleForgotPassword}>{authBusy ? 'جارٍ إرسال الرسالة...' : 'إرسال رابط الاستعادة'}</button><button className="modal-secondary" disabled={authBusy} onClick={() => setAuthMode('login')}>العودة إلى تسجيل الدخول</button></> : userEmail ? <><p>أنت مسجل الدخول بواسطة: <b dir="ltr">{userEmail}</b></p><div className="account-role"><ShieldCheck size={17}/><span>{userRole === 'platform_admin' ? 'المدير العام للمنصة' : userRole === 'store_admin' ? 'مدير متجر معتمد' : 'حساب مشتري'}</span></div>{userRole === 'customer' && <button className="modal-primary" onClick={() => { setPanel('buyer-orders'); loadBuyerOrders(); }}>طلباتي ومتابعة الشحن</button>}{userRole === 'platform_admin' && <button className="modal-primary" onClick={() => { setPanel('admin'); loadSellerApplications(); loadAdminOverview(); }}><Shield size={17}/> فتح لوحة الإدارة</button>}{userRole === 'store_admin' && <button className="modal-primary" onClick={() => { setPanel('seller-dashboard'); loadSellerDashboard(); }}>إدارة متجري</button>}{userRole === 'customer' && <button className="modal-secondary" onClick={() => { setSellerSent(false); setPanel('seller'); }}>طلب الانضمام كبائع</button>}<button className="modal-secondary" onClick={handleSignOut}><LogOut size={16}/> تسجيل الخروج</button></> : onboardingRole === null ? <><p>اختر نوع حسابك للبدء. يمكنك تغيير اختيارك قبل إنشاء الحساب.</p><div className="role-choice-grid"><button className="role-choice-card" onClick={() => { setLegacyEmailMode(false); setOnboardingRole('customer'); setAuthMode('signup'); }}><span className="role-choice-icon"><UserRound/></span><b>مشتري</b><small>تصفح المنتجات، اشترِ بسهولة، وتابع طلباتك من حساب واحد.</small><span className="role-choice-action">اختيار حساب المشتري</span></button><button className="role-choice-card" onClick={() => { setLegacyEmailMode(false); setOnboardingRole('seller'); setAuthMode('signup'); }}><span className="role-choice-icon"><Store/></span><b>بائع</b><small>قدّم بيانات متجرك وابدأ إجراءات الانضمام.</small><span className="role-choice-action">إنشاء حساب بائع</span></button></div><button className="modal-secondary" onClick={() => { setOnboardingRole('customer'); setAuthMode('login'); setLegacyEmailMode(false); }}>لدي حساب بالفعل — تسجيل الدخول</button><small className="demo-note">{dbStatus}</small></> : <><div className="onboarding-selected"><span className="role-choice-icon">{onboardingRole === 'seller' ? <Store/> : <UserRound/>}</span><span><b>{onboardingRole === 'seller' ? 'التسجيل كبائع' : 'حساب المشتري'}</b><small>{onboardingRole === 'seller' ? 'أكمل بيانات حسابك ومتجرك في النموذج نفسه.' : 'أدخل رقم هاتفك وكلمة المرور لتبدأ التسوق ومتابعة طلباتك.'}</small></span><button type="button" onClick={() => setOnboardingRole(null)}>تغيير</button></div><p>{authMode === 'login' ? 'سجّل الدخول للمتابعة بحسابك.' : 'أدخل بياناتك لإتمام التسجيل.'}</p>{authMode === 'signup' && <label>الاسم الكامل<input className="modal-input" value={authName} onChange={(event) => setAuthName(event.target.value)} placeholder="اكتب اسمك" autoComplete="name"/></label>}{onboardingRole === 'seller' && <div className="seller-onboarding-fields"><h3>بيانات المتجر</h3><label>اسم المتجر<input className="modal-input" value={sellerStoreName} onChange={(event) => setSellerStoreName(event.target.value)} placeholder="مثال: متجر الأناقة"/></label><label>رقم الهاتف (اختياري)<input className="modal-input" type="tel" dir="ltr" value={sellerPhone} onChange={(event) => setSellerPhone(event.target.value)} placeholder="+222..."/></label><label>المدينة<select className="modal-input" value={sellerCity} onChange={(event) => setSellerCity(event.target.value)}><option value="" disabled>اختر المدينة</option><option>نواكشوط</option><option>نواذيبو</option><option>أطار</option><option>كيفه</option><option>العيون</option><option>مدينة أخرى</option></select></label><label>نوع المنتجات ووصف المتجر<textarea className="modal-input" rows={3} value={sellerDescription} onChange={(event) => setSellerDescription(event.target.value)} placeholder="ما المنتجات التي ستبيعها؟ عرّفنا بمتجرك."/></label><p className="seller-fee-note">رسوم الانضمام: <b>500 أوقية جديدة</b>. بعد إرسال الطلب، تواصل مع الإدارة عبر واتساب لإتمام الإجراءات. لن تُفعّل صلاحية البيع إلا بعد موافقة الإدارة.</p></div>}{legacyEmailMode ? <label>البريد الإلكتروني<input className="modal-input" type="email" autoComplete="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} placeholder="name@example.com"/></label> : <label>رقم الهاتف<input className="modal-input" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" value={authPhone} onChange={(event) => setAuthPhone(event.target.value)} placeholder="+222 XX XX XX XX"/><small>أدخل الرقم مع مفتاح الدولة. لا نرسل رسائل أو رموز تحقق.</small></label>}<label>كلمة المرور<input className="modal-input" type="password" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} placeholder="6 أحرف على الأقل"/></label><button className="modal-primary" disabled={authBusy} onClick={handleAuth}>{authBusy ? 'جارٍ التنفيذ...' : authMode === 'login' ? 'تسجيل الدخول' : onboardingRole === 'seller' ? 'إنشاء الحساب وإرسال طلب البائع' : 'إنشاء حساب والبدء بالتسوق'}</button>{authMode === 'login' && (legacyEmailMode ? <button className="text-link" style={{ width: '100%', justifyContent: 'center', marginTop: 12 }} disabled={authBusy} onClick={() => setAuthMode('forgot')}>نسيت كلمة المرور؟</button> : <small className="demo-note">لاستعادة كلمة مرور حساب الهاتف دون رسائل، تواصل مع إدارة المنصة.</small>)}{authMode === 'login' && <button className="text-link" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} disabled={authBusy} onClick={() => setLegacyEmailMode(!legacyEmailMode)}>{legacyEmailMode ? 'العودة إلى الدخول برقم الهاتف' : 'دخول الإدارة بالبريد الإلكتروني'}</button>}<button className="modal-secondary" disabled={authBusy} onClick={() => { const nextMode = authMode === 'login' ? 'signup' : 'login'; setAuthMode(nextMode); if (nextMode === 'signup') setLegacyEmailMode(false); }}>{authMode === 'login' ? 'ليس لدي حساب — إنشاء حساب جديد' : 'لدي حساب بالفعل — تسجيل الدخول'}</button><small className="demo-note">{dbStatus} {isSupabaseConfigured ? ' ' : ' يلزم إعداد متغيرات اتصال Supabase.'}</small></>}</>}
        {panel === 'admin' && userRole === 'platform_admin' && <><span className="modal-icon"><Shield/></span><h2>لوحة إدارة بيع وشري</h2><p>مرحبًا بك مديرًا عامًا. راجع طلبات الانضمام واعتمد البائعين.</p><div className="admin-summary"><b>{sellerApplications.filter((item) => item.status === 'pending').length}</b><span>طلبات تنتظر المراجعة</span></div>{adminBusy && <p>جارٍ تحميل البيانات...</p>}{sellerApplications.length ? <div className="admin-applications">{sellerApplications.map((application) => <article className="admin-application" key={application.id}><b>{application.store_name}</b><span>{application.applicant?.display_name || "مستخدم مسجل"} · {application.applicant?.phone || "لا يوجد هاتف"} · {application.city} · {application.status === 'pending' ? 'قيد المراجعة' : application.status === 'approved' ? 'مقبول' : 'مرفوض'}</span><p>{application.description || 'لا يوجد وصف للمتجر.'}</p>{application.status === 'pending' && <div className="admin-actions"><button disabled={adminBusy} onClick={() => reviewSellerApplication(application, 'approved')}>قبول الطلب</button><button disabled={adminBusy} onClick={() => reviewSellerApplication(application, 'rejected')}>رفض</button></div>}</article>)}</div> : !adminBusy && <div className="modal-empty"><ClipboardList size={25}/><b>لا توجد طلبات بائعين حتى الآن</b><span>ستظهر الطلبات الجديدة هنا عند إرسالها.</span></div>}<button className="modal-secondary" onClick={() => { loadSellerApplications(); loadAdminOverview(); }}>تحديث بيانات الإدارة</button>
          <div className="admin-overview">
            <h3>المستخدمون المسجلون ({adminUsers.length})</h3>
            {adminUsers.map((u) => <article className="admin-application" key={u.id}><b>{u.display_name || 'مستخدم بلا اسم'}</b><span>{u.role} · {u.account_status}</span><small>{u.id}</small></article>)}
            <h3>المتاجر ({adminStores.length})</h3>
            {adminStores.map((s) => <article className="admin-application" key={s.id}><b>{s.name}</b><span>{s.city} · {s.status}</span></article>)}
            <h3>الطلبات ({adminOrders.length})</h3>
            {adminOrders.map((o) => <article className="admin-application" key={o.id}><b>{formatPrice(Number(o.total_mru || 0))}</b><span>{o.status} · {new Date(o.created_at).toLocaleDateString('ar-MR')}</span><small>رقم الطلب: {o.id}</small></article>)}
          </div></>}
        {panel === 'buyer-orders' && userRole === 'customer' && <><span className="modal-icon"><Package/></span><h2>طلباتي ومتابعة الشحن</h2>{adminBusy && <p>جارٍ تحميل طلباتك...</p>}{buyerOrders.length ? <div className="admin-applications">{buyerOrders.map((order) => <article className="admin-application" key={order.id}><b>{formatPrice(Number(order.total_mru))}</b><span>{orderStatusText(order.status)} · {new Date(order.created_at).toLocaleDateString('ar-MR')}</span><small>رقم الطلب: {order.id}</small>{order.delivery_address && <p>التوصيل إلى: {order.delivery_address.city} · {order.delivery_address.details} · هاتف: {order.delivery_address.phone}</p>}{order.items.map((item: any, index: number) => <small key={order.id + '-' + index}>{item.product_title} × {item.quantity} · {formatPrice(Number(item.unit_price_mru))}</small>)}{order.buyer_note && <p>ملاحظتك: {order.buyer_note}</p>}</article>)}</div> : !adminBusy && <div className="modal-empty"><Package size={25}/><b>لا توجد طلبات حتى الآن</b><span>عندما تطلب منتجًا من متجر معتمد ستظهر حالة طلبك هنا.</span></div>}<button className="modal-secondary" disabled={adminBusy} onClick={loadBuyerOrders}>تحديث الطلبات</button></>}
        {panel === 'seller-dashboard' && userRole === 'store_admin' && <>
          <span className="modal-icon"><Store/></span><h2>إدارة متجري</h2>
          {sellerStore && <p>{sellerStore.name} · {sellerStore.city}</p>}
          {adminBusy && <p>جارٍ تحميل بيانات المتجر...</p>}
          <div className="seller-product-form">
            <h3>إضافة منتج جديد</h3>
            <label>اسم المنتج<input className="modal-input" value={newProductTitle} onChange={(e) => setNewProductTitle(e.target.value)} placeholder="اسم المنتج"/></label>
            <label>السعر بالأوقية<input className="modal-input" type="number" min="1" value={newProductPrice} onChange={(e) => setNewProductPrice(e.target.value)} placeholder="السعر"/></label>
            <label>المدينة<input className="modal-input" value={newProductCity} onChange={(e) => setNewProductCity(e.target.value)} placeholder="مثال: نواكشوط"/></label>
            <label>الكمية المتوفرة<input className="modal-input" type="number" min="0" value={newProductStock} onChange={(e) => setNewProductStock(e.target.value)}/></label>
            <label>وصف المنتج<textarea className="modal-input" rows={2} value={newProductDescription} onChange={(e) => setNewProductDescription(e.target.value)} placeholder="تفاصيل المنتج"/></label>
            <label>رفع صورة من الجهاز (JPG أو PNG أو WebP)<input className="modal-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setNewProductImageFile(e.target.files?.[0] ?? null)}/></label>{newProductImageFile && <small className="demo-note">الصورة المختارة: {newProductImageFile.name}</small>}<label>أو رابط صورة (اختياري)<input className="modal-input" type="url" value={newProductImageUrl} onChange={(e) => setNewProductImageUrl(e.target.value)} placeholder="https://..."/></label>
            <button className="modal-primary" disabled={adminBusy || !sellerStore} onClick={submitNewProduct}>نشر المنتج</button>
          </div>
          <h3>منتجات متجري ({sellerProducts.length})</h3>
          {sellerProducts.map((p) => <article className="admin-application" key={p.id}><b>{p.title}</b><span>{formatPrice(Number(p.price_mru))} · الكمية: {p.stock_quantity ?? 'غير محدودة'} · {p.status}</span></article>)}
          <h3>الطلبات الواردة ({sellerOrders.length})</h3>
          {sellerOrders.length ? sellerOrders.map((o) => <article className="admin-application" key={o.id}><b>{formatPrice(Number(o.total_mru))}</b><span>{o.status} · {new Date(o.created_at).toLocaleDateString('ar-MR')}</span><p>{o.delivery_address ? `المستلم: ${o.delivery_address.recipient_name || ''} · الهاتف: ${o.delivery_address.phone || ''} · المدينة: ${o.delivery_address.city || ''} · العنوان: ${o.delivery_address.details || ''}` : 'لا توجد بيانات توصيل.'}</p><p>{o.buyer_note || 'لا توجد ملاحظة من المشتري.'}</p><div className="admin-actions">{o.status === 'pending' && <><button disabled={adminBusy} onClick={() => updateSellerOrderStatus(o.id, 'accepted')}>قبول الطلب</button><button disabled={adminBusy} onClick={() => updateSellerOrderStatus(o.id, 'rejected')}>رفض الطلب</button></>}{o.status === 'accepted' && <button disabled={adminBusy} onClick={() => updateSellerOrderStatus(o.id, 'preparing')}>بدء التجهيز</button>}{o.status === 'preparing' && <button disabled={adminBusy} onClick={() => updateSellerOrderStatus(o.id, 'shipped')}>تم الشحن</button>}{o.status === 'shipped' && <button disabled={adminBusy} onClick={() => updateSellerOrderStatus(o.id, 'completed')}>إكمال الطلب</button>}</div></article>) : <div className="modal-empty"><b>لا توجد طلبات واردة حتى الآن</b></div>}
          <button className="modal-secondary" onClick={loadSellerDashboard}>تحديث لوحة المتجر</button>
        </>}
        {panel === 'notifications' && <><span className="modal-icon"><Bell/></span><h2>الإشعارات</h2><div className="modal-empty"><Bell size={25}/><b>لا توجد إشعارات حتى الآن</b><span>ستظهر هنا تحديثات طلباتك ورسائل المتجر.</span></div></>}
        {panel === 'seller' && <>{sellerSent ? <><span className="modal-icon success"><CheckCircle2/></span><h2>تم إرسال طلب الانضمام كبائع</h2><p>تم حفظ طلبك. لإتمام إجراءات الانضمام، راسل إدارة بيع وشري عبر واتساب على الرقم <b dir="ltr">+222 44 24 68 48</b>، ثم ادفع رسوم الاشتراك البالغة <b>{SELLER_JOIN_FEE}</b>. بعد التواصل وإتمام الدفع ستراجع الإدارة طلبك وتوافق عليه أو ترفضه. لن تُفعّل صلاحية البيع قبل موافقة المدير.</p><a className="modal-primary" href={`https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent('السلام عليكم، أرسلت طلب الانضمام كبائع في منصة بيع وشري، وأريد إتمام إجراءات الاشتراك.')}`} target="_blank" rel="noopener noreferrer">مراسلة الإدارة عبر واتساب</a><button className="modal-secondary" onClick={() => setPanel(null)}>حسنًا</button></> : <><span className="modal-icon"><Store/></span><h2>طلب الانضمام كبائع</h2><p>يمكنك التسوق كمستخدم عادي دون موافقة الإدارة. إذا أردت فتح متجر، أرسل طلب الانضمام؛ رسوم الاشتراك {SELLER_JOIN_FEE}، وتُستكمل الإجراءات عبر واتساب الإدارة <b dir="ltr">+222 44 24 68 48</b>.</p><label>اسم المتجر<input className="modal-input" placeholder="اكتب اسم متجرك" value={sellerStoreName} onChange={(event) => setSellerStoreName(event.target.value)}/></label><label>رقم الهاتف (اختياري)<input className="modal-input" type="tel" dir="ltr" placeholder="+222..." value={sellerPhone} onChange={(event) => setSellerPhone(event.target.value)}/></label><label>المدينة<select className="modal-input" value={sellerCity} onChange={(event) => setSellerCity(event.target.value)}><option value="" disabled>اختر المدينة</option><option>نواكشوط</option><option>نواذيبو</option><option>أطار</option><option>كيفه</option><option>العيون</option><option>مدينة أخرى</option></select></label><label>نوع المنتجات ووصف المتجر<textarea className="modal-input" rows={3} placeholder="اكتب نوع المنتجات التي ستبيعها ووصفًا مختصرًا للمتجر" value={sellerDescription} onChange={(event) => setSellerDescription(event.target.value)}/></label><button className="modal-primary" disabled={adminBusy} onClick={submitSellerApplication}>{adminBusy ? 'جارٍ إرسال الطلب...' : 'إرسال طلب الانضمام'}</button><small className="demo-note">سيُحفظ الطلب في قاعدة البيانات ولن تُمنح صلاحية البائع إلا بعد موافقة المدير العام.</small></>}</>}
        {panel === 'favorites' && <><span className="modal-icon"><Heart/></span><h2>منتجاتك المفضلة</h2>{favorites.length ? <div className="favorite-list">{products.filter((p) => favorites.includes(p.id)).map((p) => <button key={p.id} onClick={() => openProduct(p)}><img src={p.image} alt=""/><span><b>{p.title}</b><small>{formatPrice(p.price)}</small></span></button>)}</div> : <div className="modal-empty"><Heart size={25}/><b>لم تضف منتجات للمفضلة بعد</b><span>اضغط على القلب في أي منتج لحفظه هنا.</span></div>}</>}
        {panel === 'product' && selectedProduct && <><div className="detail-image"><img src={selectedProduct.image} alt={selectedProduct.title}/></div><span className="product-category">{selectedProduct.category}</span><h2>{selectedProduct.title}</h2><strong className="detail-price">{formatPrice(selectedProduct.price)}</strong><p><MapPin size={15}/> {selectedProduct.city} · {selectedProduct.condition}</p>{selectedProduct.db_id && <div className="seller-product-form"><h3>بيانات التوصيل</h3><label>اسم المستلم<input className="modal-input" value={buyerRecipientName} onChange={(e) => setBuyerRecipientName(e.target.value)} placeholder="الاسم الكامل"/></label><label>رقم الهاتف<input className="modal-input" type="tel" dir="ltr" value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} placeholder="+222..."/></label><label>المدينة<input className="modal-input" value={buyerCity} onChange={(e) => setBuyerCity(e.target.value)} placeholder="مدينة التوصيل"/></label><label>العنوان بالتفصيل<input className="modal-input" value={buyerDetails} onChange={(e) => setBuyerDetails(e.target.value)} placeholder="الحي، الشارع، أقرب معلم"/></label><label>ملاحظة للمتجر (اختياري)<textarea className="modal-input" rows={2} value={buyerNote} onChange={(e) => setBuyerNote(e.target.value)} placeholder="أي تفاصيل إضافية"/></label></div>}<button className="modal-primary" disabled={adminBusy || !selectedProduct.db_id} onClick={() => handlePurchase(selectedProduct)}>{adminBusy ? 'جارٍ إرسال الطلب...' : 'تأكيد طلب الشراء'}</button><button className="modal-secondary" onClick={() => toggleFavorite(selectedProduct.id)}>{favorites.includes(selectedProduct.id) ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}</button><small className="demo-note">{selectedProduct.db_id ? "أدخل بيانات التوصيل لإرسال طلبك مباشرة إلى المتجر." : "هذا منتج تجريبي للعرض فقط، ولا يمكن شراؤه."}</small></>}
        {panel === 'store-detail' && selectedStore && <div className="store-page">
          <div className="store-hero">
            <div className="store-cover"></div>
            <div className="store-profile-row">
              <div className="store-logo-large">{selectedStore.logo_url ? <img src={selectedStore.logo_url} alt={selectedStore.name}/> : <Store size={38}/>}</div>
              <div className="store-title-block"><span className="verified-store"><ShieldCheck size={14}/> متجر معتمد</span><h2>{selectedStore.name}</h2><p><MapPin size={15}/> {selectedStore.city || 'موريتانيا'}</p></div>
            </div>
            <p className="store-description">{selectedStore.description || 'مرحباً بك في متجرنا على منصة بيع وشري. تصفح منتجاتنا واختر ما يناسبك.'}</p>
            <div className="store-stats"><span><b>{selectedStoreProducts.length}</b><small>منتج معروض</small></span><span><b>{selectedStoreCategories.length}</b><small>تصنيف</small></span><span><b>معتمد</b><small>حالة المتجر</small></span></div>
          </div>
          <div className="store-products-heading"><div><span className="section-kicker">تسوّق من هذا المتجر</span><h2>منتجات المتجر</h2></div><span className="results-count">{selectedStoreProducts.length} منتجات</span></div>
          {selectedStoreCategories.length ? selectedStoreCategories.map((category) => <section className="store-category-section" key={category}><h3>{category}</h3><div className="product-grid">{selectedStoreProducts.filter((product) => product.category === category).map((product) => <article className="product-card" key={product.id}><button className="product-open" onClick={() => openProduct(product)}><div className="product-image"><img src={product.image} alt={product.title} loading="lazy"/></div><div className="product-info"><span className="product-category">{product.category}</span><h3>{product.title}</h3><strong className="product-price">{formatPrice(product.price)}</strong><div className="product-meta"><span><MapPin size={14}/>{product.city}</span><span>{product.condition}</span></div></div></button><button className={favorites.includes(product.id) ? 'favorite-button saved' : 'favorite-button'} onClick={() => toggleFavorite(product.id)} aria-label="أضف للمفضلة"><Heart size={18} fill={favorites.includes(product.id) ? 'currentColor' : 'none'}/></button></article>)}</div></section>) : <div className="store-empty-products"><Package size={30}/><b>لم يضف المتجر منتجات بعد</b><span>ستظهر المنتجات هنا فور نشرها من صاحب المتجر.</span></div>}
        </div>}
        {panel === 'stores' && <><span className="modal-icon"><Store/></span><h2>اكتشف المتاجر المعتمدة</h2><p>تصفّح الأنشطة التجارية التي راجعتها إدارة بيع وشري ووافقت على انضمامها.</p><div className="store-search"><Search size={18}/><input value={storeQuery} onChange={(event) => setStoreQuery(event.target.value)} placeholder="ابحث باسم المتجر أو المدينة..." aria-label="البحث عن متجر"/></div>{publicStores.filter((store) => (store.name + ' ' + (store.city || '') + ' ' + (store.description || '')).toLowerCase().includes(storeQuery.trim().toLowerCase())).length ? <div className="store-directory">{publicStores.filter((store) => (store.name + ' ' + (store.city || '') + ' ' + (store.description || '')).toLowerCase().includes(storeQuery.trim().toLowerCase())).map((store) => <button type="button" className="store-directory-card store-directory-button" key={store.id} onClick={() => openStore(store)}><div className="store-card-mark">{store.logo_url ? <img src={store.logo_url} alt=""/> : <Store size={22}/>}</div><div><span className="verified-store"><ShieldCheck size={13}/> متجر معتمد</span><b>{store.name}</b><small><MapPin size={13}/>{store.city || 'موريتانيا'}</small><p>{store.description || 'متجر محلي معتمد على بيع وشري.'}</p><span className="store-visit-link">زيارة المتجر <ArrowLeft size={14}/></span></div></button>)}</div> : <div className="modal-empty"><Store size={25}/><b>{storeQuery ? 'لا توجد نتائج مطابقة' : 'لا توجد متاجر معتمدة منشورة بعد'}</b><span>{storeQuery ? 'جرّب اسم متجر أو مدينة أخرى.' : 'ستظهر المتاجر هنا بعد مراجعة الإدارة والموافقة عليها.'}</span></div>}</>}
        {panel === 'how' && <><span className="modal-icon"><ShieldCheck/></span><h2>كيف تعمل بيع وشري؟</h2><ol className="how-list"><li>تصفّح المنتجات وابحث عمّا تحتاجه.</li><li>افتح المنتج وتعرّف على سعره ومدينته.</li><li>أنشئ حسابًا لمتابعة مشترياتك.</li><li>إذا أردت البيع، قدّم طلب انضمام وانتظر موافقة الإدارة.</li></ol><button className="modal-primary" onClick={() => setPanel(null)}>فهمت</button></>}
      </section></div>}
    </div>
  );
}