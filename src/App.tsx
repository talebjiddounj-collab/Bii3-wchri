import { useMemo, useState } from 'react';
import { Search, MapPin, Heart, ShoppingBag, Menu, ArrowLeft, SlidersHorizontal, ShieldCheck, Store, Plus, ChevronDown, LayoutGrid, UserRound, Bell } from 'lucide-react';
import { categories, products } from './data';

const formatPrice = (value: number) => new Intl.NumberFormat('ar-MR').format(value) + ' أوقية';

export default function App() {
  const [activeCategory, setActiveCategory] = useState('الكل');
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState<number[]>([]);
  const [activeNav, setActiveNav] = useState('الرئيسية');
  const [showAll, setShowAll] = useState(false);

  const visibleProducts = useMemo(() => products.filter((product) => {
    const matchesCategory = activeCategory === 'الكل' || product.category === activeCategory;
    const matchesQuery = (product.title + ' ' + product.city + ' ' + product.category).toLowerCase().includes(query.trim().toLowerCase());
    return matchesCategory && matchesQuery;
  }), [activeCategory, query]);

  const toggleFavorite = (id: number) => setFavorites((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);

  return (
    <div className="app-shell">
      <div className="top-strip"><div className="container strip-inner"><span>منصة البيع والشراء الأولى في موريتانيا</span><span className="strip-note"><ShieldCheck size={14}/> تسوّق بثقة وأمان</span></div></div>
      <header className="header">
        <div className="container header-inner">
          <a className="brand" href="#" onClick={() => { setActiveNav('الرئيسية'); setActiveCategory('الكل'); }}>
            <span className="brand-mark"><ShoppingBag size={24}/></span>
            <span><strong>بيع وشري</strong><small>Bii3 w Chri</small></span>
          </a>
          <nav className="desktop-nav" aria-label="التنقل الرئيسي">
            {['الرئيسية', 'الأقسام', 'المتاجر', 'كيف نعمل'].map((item) => <button key={item} className={activeNav === item ? 'nav-link active' : 'nav-link'} onClick={() => { setActiveNav(item); if (item === 'الأقسام') document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth' }); }}>{item}</button>)}
          </nav>
          <div className="header-actions"><button className="icon-button" aria-label="الإشعارات"><Bell size={19}/></button><button className="account-button"><UserRound size={17}/> حسابي</button><button className="sell-button"><Plus size={18}/> أضف إعلانك</button></div>
          <button className="mobile-menu" aria-label="فتح القائمة"><Menu/></button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container hero-grid">
            <div className="hero-copy">
              <span className="eyebrow"><span className="eyebrow-dot"/> سوقك أقرب إليك</span>
              <h1>كل ما تبحث عنه،<br/><em>في مكان واحد.</em></h1>
              <p>اكتشف منتجات مميزة من بائعين في موريتانيا، أو اعرض منتجاتك للبيع بكل سهولة.</p>
              <div className="hero-search">
                <Search size={21}/>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ماذا تبحث عنه اليوم؟" aria-label="ابحث عن منتج"/>
                <button onClick={() => document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })}>ابحث الآن <ArrowLeft size={17}/></button>
              </div>
              <div className="hero-meta"><span><ShieldCheck size={16}/> تجربة تسوق موثوقة</span><span><MapPin size={16}/> جميع مدن موريتانيا</span></div>
            </div>
            <div className="hero-art">
              <div className="hero-image-wrap"><img src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&q=90" alt="متجر عصري"/></div>
              <div className="floating-card floating-top"><span className="floating-icon"><Store size={19}/></span><span><b>متاجر محلية</b><small>اكتشف بائعين بالقرب منك</small></span></div>
              <div className="floating-card floating-bottom"><span className="rating-stars">★ ★ ★ ★ ★</span><b>تسوّق بثقة</b><small>تجربة أسهل للجميع</small></div>
              <div className="hero-orbit"/>
            </div>
          </div>
        </section>

        <section className="trust-row"><div className="container trust-grid"><div><span className="trust-icon"><ShieldCheck/></span><span><b>تسوّق بثقة</b><small>متابعة واضحة للطلبات</small></span></div><div><span className="trust-icon"><Store/></span><span><b>بائعون معتمدون</b><small>متاجر بعد مراجعة الطلب</small></span></div><div><span className="trust-icon"><MapPin/></span><span><b>من كل موريتانيا</b><small>منتجات من مدن متعددة</small></span></div></div></section>

        <section className="section container" id="categories">
          <div className="section-heading"><div><span className="section-kicker">تصفّح كما تحب</span><h2>تسوّق حسب القسم</h2></div><button className="text-link" onClick={() => setActiveCategory('الكل')}>عرض كل الأقسام <ArrowLeft size={16}/></button></div>
          <div className="category-grid">{categories.map((category) => <button key={category.name} onClick={() => { setActiveCategory(category.name); document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' }); }} className={activeCategory === category.name ? 'category-card selected' : 'category-card'}><span className="category-symbol">{category.icon}</span><b>{category.name}</b><ArrowLeft size={15}/></button>)}</div>
        </section>

        <section className="section products-section" id="products"><div className="container">
          <div className="section-heading"><div><span className="section-kicker">مختارة بعناية</span><h2>اكتشف المنتجات</h2><p className="section-subtitle">أحدث الإعلانات والمنتجات المتاحة في السوق</p></div><button className="filter-button" onClick={() => { setActiveCategory('الكل'); setQuery(''); }}><SlidersHorizontal size={17}/> إعادة ضبط</button></div>
          <div className="filter-line"><div className="chips">{categories.slice(0, 5).map((category) => <button key={category.name} onClick={() => setActiveCategory(category.name)} className={activeCategory === category.name ? 'chip active' : 'chip'}>{category.name}</button>)}</div><span className="results-count">{visibleProducts.length} منتجات</span></div>
          {visibleProducts.length ? <div className="product-grid">{(showAll ? visibleProducts : visibleProducts.slice(0, 8)).map((product) => <article className="product-card" key={product.id}><div className="product-image"><img src={product.image} alt={product.title} loading="lazy"/>{product.featured && <span className="product-tag">مميز</span>}<button className={favorites.includes(product.id) ? 'favorite-button saved' : 'favorite-button'} aria-label="أضف للمفضلة" onClick={() => toggleFavorite(product.id)}><Heart size={18} fill={favorites.includes(product.id) ? 'currentColor' : 'none'}/></button></div><div className="product-info"><span className="product-category">{product.category}</span><h3>{product.title}</h3><strong className="product-price">{formatPrice(product.price)}</strong><div className="product-meta"><span><MapPin size={14}/>{product.city}</span><span>{product.condition}</span></div></div></article>)}</div> : <div className="empty-state"><Search size={28}/><b>لم نعثر على منتجات مطابقة</b><span>جرّب كلمة بحث أو قسمًا آخر.</span><button onClick={() => { setQuery(''); setActiveCategory('الكل'); }}>عرض جميع المنتجات</button></div>}
          {visibleProducts.length > 8 && <div className="center-action"><button className="outline-button" onClick={() => setShowAll(!showAll)}>{showAll ? 'عرض أقل' : 'عرض المزيد'} <ChevronDown size={16}/></button></div>}
        </div></section>

        <section className="seller-banner container"><div className="seller-copy"><span className="section-kicker">لديك ما تريد بيعه؟</span><h2>حوّل منتجاتك إلى فرص جديدة.</h2><p>قدّم طلب الانضمام كبائع، وبعد الموافقة يمكنك إنشاء متجرك وإدارة منتجاتك وطلباتك.</p><button className="sell-button large"><Plus size={18}/> ابدأ البيع معنا</button></div><div className="seller-visual"><div className="seller-circle"><Store size={74}/></div><span className="seller-spark">✦</span></div></section>
      </main>

      <footer className="footer"><div className="container footer-inner"><div className="brand footer-brand"><span className="brand-mark"><ShoppingBag size={22}/></span><span><strong>بيع وشري</strong><small>Bii3 w Chri</small></span></div><p>بيع بسهولة، واشترِ بثقة.</p><span>© 2026 بيع وشري. جميع الحقوق محفوظة.</span></div></footer>
      <nav className="mobile-bottom"><button className="active"><LayoutGrid size={19}/>الرئيسية</button><button onClick={() => document.getElementById('categories')?.scrollIntoView({ behavior: 'smooth' })}><Menu size={19}/>الأقسام</button><button><Heart size={19}/>المفضلة</button><button><UserRound size={19}/>حسابي</button></nav>
    </div>
  );
}