import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Search } from 'lucide-react';
import {
  CATEGORY_TABS,
  CartItem,
  CategoryId,
  FurnitureProduct,
  PRODUCTS,
  WoodFinishOption,
} from './data/furniture';
import { DEFAULT_SITE_CONTENT, type SiteContent } from './data/siteContent';
import { fetchCatalogAndSiteContent } from './api';
import { Navbar } from './components/Navbar';
import { ProductCard } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { CraftSection } from './components/CraftSection';
import { CustomOrderSection } from './components/CustomOrderSection';
import { OrderTrackingModal } from './components/OrderTrackingModal';
import { AdminDashboard } from './components/AdminDashboard';

const CART_STORAGE_KEY = 'yavir_woodcraft_cart_v1';

export default function App() {
  const [activeCategory, setActiveCategory] = useState<CategoryId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<FurnitureProduct | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [trackingOrderNum, setTrackingOrderNum] = useState<string | null>(null);
  const [isAdminOpen, setIsAdminOpen] = useState(() =>
    typeof window !== 'undefined' ? window.location.hash === '#admin' : false
  );
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [addedNotice, setAddedNotice] = useState<string | null>(null);
  const [liveProducts, setLiveProducts] = useState<FurnitureProduct[]>(PRODUCTS);
  const [siteContent, setSiteContent] = useState<SiteContent>(DEFAULT_SITE_CONTENT);

  useEffect(() => {
    const onHashChange = () => {
      setIsAdminOpen(window.location.hash === '#admin');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openAdmin = useCallback(() => {
    window.location.hash = 'admin';
    setIsAdminOpen(true);
    window.scrollTo({ top: 0 });
  }, []);

  const closeAdmin = useCallback(() => {
    if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setIsAdminOpen(false);
  }, []);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as CartItem[];
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const refreshStorefrontData = useCallback(() => {
    void fetchCatalogAndSiteContent().then((data) => {
      setLiveProducts(data.products);
      setSiteContent(data.siteContent);
    });
  }, []);

  useEffect(() => {
    refreshStorefrontData();
  }, [refreshStorefrontData]);

  useEffect(() => {
    setHeroImgFailed(false);
  }, [siteContent.heroImage]);

  useEffect(() => {
    if (typeof document !== 'undefined' && siteContent.brandName) {
      document.title = `${siteContent.brandName} — Меблі з натурального дерева ручної роботи`;
    }
  }, [siteContent.brandName]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    if (!addedNotice) return;
    const timer = window.setTimeout(() => setAddedNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [addedNotice]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return liveProducts.filter((product) => {
      const matchesCategory = activeCategory === 'all' || product.category === activeCategory;
      const matchesQuery =
        !query ||
        product.name.toLowerCase().includes(query) ||
        product.defaultWood.toLowerCase().includes(query) ||
        product.categoryLabel.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
  }, [liveProducts, activeCategory, searchQuery]);

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  function handleAddToCart(product: FurnitureProduct, finish: WoodFinishOption) {
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.product.id === product.id && item.finish.id === finish.id
      );
      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + 1,
        };
        return updated;
      }
      return [...prev, { product, finish, quantity: 1 }];
    });
    setAddedNotice(`${product.name} (${finish.name})`);
  }

  function handleUpdateQty(productId: string, finishId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId && item.finish.id === finishId) {
            return { ...item, quantity: item.quantity + delta };
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
  }

  function handleRemoveItem(productId: string, finishId: string) {
    setCart((prev) =>
      prev.filter((item) => !(item.product.id === productId && item.finish.id === finishId))
    );
  }

  const showCustomGridCard = activeCategory === 'all' && searchQuery.trim() === '';

  if (isAdminOpen) {
    return (
      <AdminDashboard
        onStorefrontUpdated={refreshStorefrontData}
        onExitAdmin={closeAdmin}
      />
    );
  }

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F9F8F6] text-[#191816]">
      <Navbar
        cartCount={totalCartItems}
        onOpenCart={() => setIsCartOpen(true)}
        siteContent={siteContent}
      />

      <main className="flex-1">
        {/* Section 1: Storefront Hero */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Hero Left Copy */}
            <div className="lg:col-span-5 flex flex-col justify-between bg-[#F2EFE9] border border-[#E4DFD6] rounded-xl p-7 sm:p-10">
              <div className="space-y-5">
                <p className="text-xs font-medium text-[#6B635B]">{siteContent.heroEyebrow}</p>

                <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold text-[#191816] leading-[1.15] text-balance">
                  {siteContent.heroTitle}
                </h1>

                <p className="text-sm sm:text-base text-[#524C45] leading-relaxed max-w-md">
                  {siteContent.heroSubtitle}
                </p>
              </div>

              <div className="pt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#collection"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <span>{siteContent.heroPrimaryCta}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>

                <a
                  href="#custom-order"
                  className="px-3 py-2 text-sm font-medium text-[#191816] hover:text-[#283D32] transition-colors whitespace-nowrap shrink-0"
                >
                  {siteContent.heroSecondaryCta}
                </a>
              </div>
            </div>

            {/* Hero Right Visual */}
            <div className="lg:col-span-7 rounded-xl overflow-hidden border border-[#E4DFD6] bg-[#EFECE6] min-h-[280px] sm:min-h-[380px]">
              {!heroImgFailed ? (
                <img
                  src={siteContent.heroImage}
                  alt={siteContent.heroTitle}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover lg:h-full"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-10 text-sm text-[#524C45]">
                  {siteContent.brandName} · {siteContent.brandSubtitle}
                </div>
              )}
            </div>
          </div>

          {/* 4-Column Workshop Facts Strip */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E4DFD6] rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E4DFD6]">
            {siteContent.facts.map((fact, idx) => (
              <div key={`${fact.metric}-${idx}`} className="p-5 space-y-1">
                <div className="font-display text-lg font-semibold text-[#191816] tabular-nums">
                  {fact.metric}
                </div>
                <p className="text-xs text-[#6B635B] leading-relaxed">{fact.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 2: Featured Collection Grid */}
        <section id="collection" className="py-12 sm:py-16 border-t border-[#E4DFD6]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#6B635B]">{siteContent.collectionEyebrow}</p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#191816]">
                  {siteContent.collectionTitle}
                </h2>
              </div>

              {/* Filter Tabs + Search */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div
                  role="tablist"
                  aria-label="Фільтр категорій меблів"
                  className="flex flex-wrap items-center gap-1 p-1 bg-[#EFECE6] rounded-lg"
                >
                  {CATEGORY_TABS.map((tab) => {
                    const active = activeCategory === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveCategory(tab.id)}
                        className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white text-[#191816] shadow-xs'
                            : 'text-[#524C45] hover:text-[#191816]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <label className="relative flex items-center">
                  <Search
                    className="w-4 h-4 text-[#6B635B] absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Пошук за назвою або породою..."
                    aria-label="Пошук меблів"
                    className="w-full sm:w-56 pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-[#E4DFD6] rounded-lg focus:outline-none focus:border-[#283D32]"
                  />
                </label>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="py-14 text-center bg-white border border-[#E4DFD6] rounded-lg space-y-3">
                <p className="text-base font-medium text-[#191816]">
                  За вашим запитом виробів не знайдено
                </p>
                <p className="text-sm text-[#6B635B]">
                  Спробуйте іншу категорію або замовляйте виготовлення за власним ескізом.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('all');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md transition-colors cursor-pointer"
                >
                  Скинути фільтри
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onSelect={setSelectedProduct}
                    onQuickAdd={handleAddToCart}
                  />
                ))}

                {/* Architectural Bespoke Card */}
                {showCustomGridCard && (
                  <article className="flex flex-col justify-between bg-[#F2EFE9] border border-[#E4DFD6] rounded-lg overflow-hidden">
                    <div className="aspect-[4/3] w-full bg-[#EAE5DB] p-6 flex flex-col justify-between border-b border-[#E4DFD6]">
                      <div className="text-xs text-[#6B635B]">{siteContent.bespokeCardEyebrow}</div>
                      <svg
                        viewBox="0 0 240 120"
                        className="w-full h-28 stroke-[#524C45] fill-none"
                        strokeWidth="1.2"
                        aria-hidden="true"
                      >
                        <rect x="24" y="26" width="192" height="12" rx="1" />
                        <line x1="42" y1="38" x2="36" y2="104" />
                        <line x1="198" y1="38" x2="204" y2="104" />
                        <line x1="24" y1="14" x2="216" y2="14" strokeDasharray="3 3" />
                        <text x="96" y="10" className="fill-[#6B635B] stroke-none text-[10px]">
                          160 – 320 см
                        </text>
                      </svg>
                      <div className="text-xs text-[#6B635B]">
                        Креслення · Вибір живого слябу чи дошки
                      </div>
                    </div>

                    <div className="flex-1 flex flex-col justify-between p-5 sm:p-6 gap-4">
                      <div className="space-y-1.5">
                        <div className="text-xs text-[#6B635B]">{siteContent.bespokeCardBadge}</div>
                        <h3 className="font-display text-lg font-semibold text-[#191816]">
                          {siteContent.bespokeCardTitle}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#524C45] leading-relaxed">
                          {siteContent.bespokeCardDescription}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#DFD9CE] flex items-center justify-between">
                        <span className="text-sm font-medium text-[#191816]">
                          {siteContent.bespokeCardFootnote}
                        </span>
                        <a
                          href="#custom-order"
                          className="px-3.5 py-2 text-xs font-medium text-white bg-[#283D32] hover:bg-[#1F3027] rounded-md transition-colors whitespace-nowrap shrink-0"
                        >
                          {siteContent.bespokeCardCta}
                        </a>
                      </div>
                    </div>
                  </article>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Section 3: Craftsmanship & Materials */}
        <CraftSection siteContent={siteContent} />

        {/* Section 4: Bespoke Commission Request */}
        <CustomOrderSection siteContent={siteContent} />
      </main>

      {/* Clean Minimalist Footer */}
      <footer className="border-t border-[#E4DFD6] bg-[#F2EFE9] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="font-display text-xl font-semibold text-[#191816]">
              {siteContent.brandName}
            </div>
            <p className="text-xs text-[#6B635B]">{siteContent.footerAddress}</p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#524C45]">
            <a href="#collection" className="hover:text-[#191816] transition-colors">
              {siteContent.navCollection}
            </a>
            <a href="#craft" className="hover:text-[#191816] transition-colors">
              {siteContent.navCraft}
            </a>
            <button
              type="button"
              onClick={() => setTrackingOrderNum('')}
              className="hover:text-[#191816] transition-colors cursor-pointer"
            >
              {siteContent.footerTrackLabel}
            </button>
            <button
              type="button"
              onClick={openAdmin}
              className="hover:text-[#191816] transition-colors cursor-pointer"
            >
              {siteContent.footerAdminLabel}
            </button>
          </div>
        </div>
      </footer>

      {/* Added-to-cart non-blocking feedback bar */}
      {addedNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 max-w-sm bg-[#191816] text-white px-4 py-3 rounded-lg shadow-xl flex items-center justify-between gap-4 border border-white/10"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Check className="w-4 h-4 text-[#8FC1A3] shrink-0" aria-hidden="true" />
            <span className="text-xs sm:text-sm truncate">Додано: {addedNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setAddedNotice(null);
              setIsCartOpen(true);
            }}
            className="text-xs font-semibold text-[#C8E4D3] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Відкрити кошик
          </button>
        </div>
      )}

      {/* Product Detail Modal (PDP) */}
      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        warrantyNote={siteContent.warrantyNote}
        freeDeliveryThreshold={siteContent.freeDeliveryThreshold}
      />

      {/* Slide-over Cart & Checkout Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        items={cart}
        onClose={() => setIsCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onOpenTracking={(ordNum) => setTrackingOrderNum(ordNum)}
        freeDeliveryThreshold={siteContent.freeDeliveryThreshold}
        deliveryFeeAmount={siteContent.deliveryFee}
      />

      {/* Public Order Status Tracking Modal */}
      <OrderTrackingModal
        isOpen={trackingOrderNum !== null}
        initialOrderNumber={trackingOrderNum ?? ''}
        onClose={() => setTrackingOrderNum(null)}
      />
    </div>
  );
}
