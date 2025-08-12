import React, { useMemo, useState } from 'react';
import { Menu, Search, ShoppingBag, User, ArrowLeft, Heart, Star, Phone, X, Plus, Minus, ArrowRight } from 'lucide-react';
import { formatPriceTry } from './utils/price';
import scrapedProducts from './data/products.json';

interface Product {
  id: string;
  name: string;
  price: string | number;
  image: string;
  category: string;
  page?: number;
  sourceUrl?: string;
  outOfStock?: boolean;
  stockStatus?: string;
  description: string;
  details: {
    material: string;
    gemstone: string;
    size: string;
    craftsmanship: string;
  };
  gallery: string[];
}

const products: Product[] = (scrapedProducts as any[])
  .filter(p => p?.name && p?.image && !/instagram|facebook|whatsapp|slider|sl\u0131der|guvenli|güvenli/i.test(String(p.name)))
  .map((p) => ({
    id: String(p.id || p.name),
    name: String(p.name),
    price: String(p.price || ''),
    image: String(p.image),
    category: String(p.category || 'new-collection'),
    page: typeof p.page === 'number' ? p.page : 1,
    sourceUrl: typeof p.sourceUrl === 'string' ? p.sourceUrl : '',
    outOfStock: Boolean(p.outOfStock),
    stockStatus: typeof p.stockStatus === 'string' ? p.stockStatus : undefined,
    description: String(p.description || p.name),
    details: { material: '-', gemstone: '-', size: 'Standart', craftsmanship: '-' },
    gallery: [],
  }));

function App() {
  const normalizeCategory = (value: string): string => {
    if (!value) return '';
    return value
      .toLowerCase()
      .trim()
      .replace(/ç/g, 'c')
      .replace(/ğ/g, 'g')
      .replace(/ı/g, 'i')
      .replace(/İ/g, 'i')
      .replace(/ö/g, 'o')
      .replace(/ş/g, 's')
      .replace(/ü/g, 'u')
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');
  };
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState('home');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [cart, setCart] = useState<{[key: string]: number}>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [showProductDetails, setShowProductDetails] = useState(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const ITEMS_PER_PAGE = 20;
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login'|'register'>('login');
  const [detailQty, setDetailQty] = useState<number>(1);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => !!localStorage.getItem('authUser'));
  const [cartGateOpen, setCartGateOpen] = useState<boolean>(false);

  // Site yapısına uygun sayfa aralıkları
  const categoryPageMap: Record<string, number[]> = {
    'bayan-bileklik': Array.from({ length: 7 }, (_, i) => i + 1),
    'bayan-kolye': Array.from({ length: 9 }, (_, i) => i + 1),
    'bayan-yuzuk-kombin': Array.from({ length: 6 }, (_, i) => i + 1),
    'bayan-kupe': Array.from({ length: 11 }, (_, i) => i + 1),
    'new-collection': Array.from({ length: 3 }, (_, i) => i + 1),
    'erkek-bileklik': [1],
    'erkek-yuzuk': [1],
    'erkek-kolye': [1],
    'erkek-kupe': [1],
  };

  // Hash tabanlı yönlendirme (#/kategori/sayfa/3)
  const parseHash = () => {
    const hash = window.location.hash || '';
    const m = hash.match(/^#?\/(home|bayan-bileklik|bayan-kolye|bayan-yuzuk-kombin|bayan-kupe|erkek-bileklik|erkek-yuzuk|erkek-kolye|erkek-kupe|new-collection|altin-kaplama-vip)(?:\/sayfa\/(\d+))?/i);
    const p = hash.match(/^#?\/p\/(.+)/i);
    if (m) {
      const section = m[1].toLowerCase();
      const pageNum = m[2] ? parseInt(m[2], 10) : 1;
      return { section, page: Number.isFinite(pageNum) ? pageNum : 1 };
    }
    if (p) {
      return { section: `page:${decodeURIComponent(p[1])}`, page: 1 };
    }
    return { section: 'home', page: 1 };
  };

  const setHash = (section: string, page: number = 1) => {
    const normalized = normalizeCategory(section);
    if (normalized === 'home') {
      window.location.hash = '/home';
    } else {
      window.location.hash = `/${normalized}/sayfa/${page}`;
    }
  };

  const openStatic = (slug: string) => {
    window.location.href = `/#/p/${encodeURIComponent(slug)}`;
    setActiveSection(`page:${slug}`);
    setShowProductDetails(false);
    setSelectedProduct(null);
  };

  const handleNavClick = (section: string) => {
    const normalized = section.toLowerCase();
    setActiveSection(normalized);
    const firstPage = categoryPageMap[normalized]?.[0] ?? 1;
    setCurrentPage(firstPage);
    setHash(normalized, firstPage);
    setSelectedProduct(null);
    setMenuOpen(false);
    setSearchOpen(false);
  };

  const navItems = [
    { key: 'bayan-bileklik', label: 'Bayan Bileklik' },
    { key: 'bayan-kolye', label: 'Bayan Kolye' },
    { key: 'bayan-yuzuk-kombin', label: 'Bayan Yüzük ve Kombinler' },
    { key: 'bayan-kupe', label: 'Bayan Küpe' },
    { key: 'erkek-bileklik', label: 'Erkek Bileklik' },
    { key: 'erkek-yuzuk', label: 'Erkek Yüzük' },
    { key: 'erkek-kolye', label: 'Erkek Kolye' },
    { key: 'erkek-kupe', label: 'Erkek Küpe' },
    { key: 'new-collection', label: 'Yeni Koleksiyon' },
    { key: 'altin-kaplama-vip', label: 'Altın Kaplama VIP' },
  ];

  const getSectionLabel = (key: string) => {
    if (key === 'home') return 'Anasayfa';
    const found = navItems.find(n => n.key === key);
    return found ? found.label : key;
  };

  const handleSearch = () => {
    setSearchOpen(!searchOpen);
    if (!searchOpen) {
      setSearchQuery('');
    }
  };

  const handleUserAccount = () => {
    setAuthOpen(true);
    setAuthMode('login');
  };

  const handleShoppingBag = () => {
    if (!isAuthenticated) {
      setCartGateOpen(true);
      return;
    }
    setCartOpen(true);
  };

  const handleViewCollection = () => {
    setActiveSection('new-collection');
  };

  const toggleMobileMenu = () => {
    setMenuOpen(!menuOpen);
  };

  const handleProductClick = (product: Product) => {
    setSelectedProduct(product);
    setShowProductDetails(true);
    setDetailQty(1);
  };

  const handleBackToProducts = () => {
    setSelectedProduct(null);
    setShowProductDetails(false);
  };

  const toggleFavorite = (productId: string) => {
    setFavorites(prev => 
      prev.includes(productId) 
        ? prev.filter(id => id !== productId)
        : [...prev, productId]
    );
  };

  const addToCart = (productId: string) => {
    setCart(prev => ({
      ...prev,
      [productId]: (prev[productId] || 0) + 1
    }));
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => {
      const newCart = { ...prev };
      if (newCart[productId] > 1) {
        newCart[productId]--;
      } else {
        delete newCart[productId];
      }
      return newCart;
    });
  };

  const normalizedActive = normalizeCategory(activeSection);
  const categoryProducts = useMemo(() => {
    if (normalizedActive === 'home') return products;
    return products.filter(p => normalizeCategory(p.category) === normalizedActive);
  }, [normalizedActive, products]);

  const availablePages = useMemo(() => {
    // Öncelik: siteye göre sabit aralık; yoksa veriden türet (20 ürün/sayfa)
    const fixed = categoryPageMap[normalizedActive];
    if (fixed && fixed.length) return fixed;
    const count = categoryProducts.length;
    const total = Math.max(1, Math.ceil(count / ITEMS_PER_PAGE));
    return Array.from({ length: total }, (_, i) => i + 1);
  }, [categoryProducts, normalizedActive]);

  React.useEffect(() => {
    // Reset page when section changes or current page becomes invalid
    if (normalizedActive === 'home') {
      setCurrentPage(1);
      return;
    }
    if (availablePages.length > 0 && !availablePages.includes(currentPage)) {
      setCurrentPage(availablePages[0]);
    }
  }, [normalizedActive, availablePages]);

  // Hash değişimini dinle ve başlangıçta uygula
  React.useEffect(() => {
    const applyFromHash = () => {
      const { section, page } = parseHash();
      setActiveSection(section);
      setCurrentPage(page);
      setSelectedProduct(null);
      setShowProductDetails(false);
    };
    applyFromHash();
    window.addEventListener('hashchange', applyFromHash);
    return () => window.removeEventListener('hashchange', applyFromHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getFilteredProducts = () => {
    const hasQuery = searchOpen && searchQuery.trim().length > 0;
    const query = searchQuery.toLowerCase();
    if (hasQuery) {
      const filteredAll = products.filter(p =>
        p.name.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        normalizeCategory(p.category).includes(normalizeCategory(query))
      );
      return filteredAll;
    }
    if (activeSection === 'home') return products.slice(0, 6);

    // Öncelik: verideki gerçek page meta'sı
    const hasPageMeta = categoryProducts.some(p => typeof p.page === 'number' && p.page > 0);
    let filtered: Product[];
    if (hasPageMeta) {
      filtered = categoryProducts.filter(p => (typeof p.page === 'number' ? p.page : 1) === currentPage);
      // Eğer bu sayfada veri yoksa (eksik meta), deterministic fallback
      if (filtered.length === 0) {
        const ordered = categoryProducts
          .slice()
          .sort((a, b) => String(a.sourceUrl || a.name).localeCompare(String(b.sourceUrl || b.name)));
        const start = (currentPage - 1) * ITEMS_PER_PAGE;
        const end = start + ITEMS_PER_PAGE;
        filtered = ordered.slice(start, end);
      }
    } else {
      // Veride page yoksa: 20 ürün/sayfa otomatik böl
      const ordered = categoryProducts
        .slice()
        .sort((a, b) => String(a.sourceUrl || a.name).localeCompare(String(b.sourceUrl || b.name)));
      const start = (currentPage - 1) * ITEMS_PER_PAGE;
      const end = start + ITEMS_PER_PAGE;
      filtered = ordered.slice(start, end);
    }

    if (hasQuery) {
      filtered = filtered.filter(p =>
        p.name.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        normalizeCategory(p.category).includes(normalizeCategory(query))
      );
    }

    return filtered;
  };

  const displayedProducts = useMemo(() => getFilteredProducts(), [activeSection, products, searchQuery, searchOpen, currentPage]);

  const cartItems = useMemo(() => {
    return products.filter(p => cart[p.id]);
  }, [cart, products]);

  const cartTotal = useMemo(() => {
    return cartItems.reduce((total, item) => {
      const price = typeof item.price === 'string' ? parseFloat(item.price.replace(/[^\d,]/g, '').replace(',', '.')) : Number(item.price);
      return total + (price * cart[item.id]);
    }, 0);
  }, [cartItems, cart]);

  const cartItemCount = useMemo(() => {
    return Object.values(cart).reduce((sum, count) => sum + count, 0);
  }, [cart]);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (searchOpen) {
          setSearchOpen(false);
        } else if (selectedProduct) {
          setSelectedProduct(null);
        } else if (cartOpen) {
          setCartOpen(false);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [searchOpen, selectedProduct, cartOpen]);

  // Scroll to top on section change so new category products appear at the top
  React.useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSection]);

  const renderHomePage = () => (
    <main className="relative z-30 min-h-screen pt-24 md:pt-28 lg:pt-32">
      {/* Hero Section */}
      <section className="relative flex items-center justify-center min-h-[calc(100vh-8rem)] px-8">
        {/* Background Effects */}
        <div className="absolute inset-0 bg-gradient-to-br from-gray-900 via-black to-gray-800">
          {/* Floating orbs with different animations */}
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-gradient-to-r from-amber-200/10 to-emerald-200/10 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-1/4 right-1/3 w-64 h-64 bg-gradient-to-r from-emerald-200/10 to-amber-200/10 rounded-full blur-2xl animate-bounce" />
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-gradient-to-r from-amber-300/20 to-emerald-300/20 rounded-full blur-xl animate-ping" />
          
          {/* Additional floating elements */}
          <div className="absolute top-1/3 right-1/4 w-20 h-20 bg-gradient-to-r from-amber-100/20 to-emerald-100/20 rounded-full blur-lg animate-pulse delay-1000" />
          <div className="absolute bottom-1/3 left-1/6 w-16 h-16 bg-gradient-to-r from-emerald-100/20 to-amber-100/20 rounded-full blur-md animate-bounce delay-500" />
          <div className="absolute top-3/4 left-3/4 w-24 h-24 bg-gradient-to-r from-amber-200/15 to-emerald-200/15 rounded-full blur-xl animate-ping delay-1500" />
          
          {/* Subtle moving gradients */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-amber-500/5 to-transparent animate-pulse" />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-emerald-500/5 to-transparent animate-pulse delay-1000" />
        </div>

        {/* Main Content */}
        <div className="relative z-10 text-center max-w-6xl mx-auto">
          {/* Brand Name */}
          <div className="mb-12">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-serif text-white/95 tracking-wider mb-4">
              <span className="bg-gradient-to-r from-amber-300 via-amber-200 to-emerald-300 bg-clip-text text-transparent">
                styleofcarmen
              </span>
            </h1>
            <div className="gold-divider mx-auto mb-6" />
            <p className="text-lg lg:text-xl font-serif font-light tracking-wide bg-gradient-to-r from-amber-200 via-emerald-200 to-amber-300 bg-clip-text text-transparent">
              Zarafetin Sığınağı
            </p>
          </div>

          {/* Hero Image - BÜYÜTÜLMÜŞ KISIM */}
          <div className="relative mb-12">
            <div className="relative w-[10rem] h-[10rem] sm:w-[14rem] sm:h-[14rem] lg:w-[18rem] lg:h-[18rem] xl:w-[22rem] xl:h-[22rem] 2xl:w-[26rem] 2xl:h-[26rem] mx-auto">
              <div className="absolute inset-0 bg-gradient-radial from-amber-400/20 via-emerald-400/10 to-transparent rounded-full blur-xl" />
              
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative w-full h-full flex items-center justify-center rounded-2xl">
                  <img
                    src="https://www.styleofcarmen.com/uploads/logo2.png"
                    alt="styleofcarmen logo"
                    className="w-[100%] h-[100%] object-contain drop-shadow-[0_100px_64px_rgba(0,0,0,0.55)] glow-white logo-white"
                  />
                </div>
                <div className="absolute top-1/4 left-1/3 w-3 h-3 bg-gradient-to-r from-amber-200 to-emerald-200 rounded-full animate-ping opacity-80" />
                <div className="absolute top-1/2 right-1/4 w-2 h-2 bg-gradient-to-r from-emerald-200 to-amber-200 rounded-full animate-pulse opacity-90" />
                <div className="absolute bottom-1/3 left-1/2 w-2 h-2 bg-gradient-to-r from-amber-300 to-emerald-300 rounded-full animate-ping opacity-80" />
                
                {/* Additional floating particles around logo */}
                <div className="absolute top-1/6 right-1/6 w-1.5 h-1.5 bg-gradient-to-r from-amber-100 to-emerald-100 rounded-full animate-bounce delay-300" />
                <div className="absolute bottom-1/6 left-1/6 w-1 h-1 bg-gradient-to-r from-emerald-100 to-amber-100 rounded-full animate-pulse delay-700" />
                <div className="absolute top-2/3 right-1/3 w-1.5 h-1.5 bg-gradient-to-r from-amber-200 to-emerald-200 rounded-full animate-ping delay-500" />
            </div>
          </div>
        </div>

          {/* Features */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-amber-300/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">✨</span>
              </div>
              <h3 className="text-lg font-serif bg-gradient-to-r from-amber-200 to-emerald-200 bg-clip-text text-transparent"></h3>
              <p className="text-white/60 font-serif text-sm">El işçiliği ile üretilen özel tasarımlar</p>
            </div>
            
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-emerald-300/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">💎</span>
              </div>
              <h3 className="text-lg font-serif bg-gradient-to-r from-emerald-200 to-amber-200 bg-clip-text text-transparent">Sertifikalı</h3>
              <p className="text-white/60 font-serif text-sm">Gerçek taşlar ve sertifikalı ürünler</p>
            </div>
            
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-amber-300/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">🚚</span>
              </div>
              <h3 className="text-lg font-serif bg-gradient-to-r from-amber-200 to-emerald-200 bg-clip-text text-transparent">Güvenli Alışveriş</h3>
              <p className="text-white/60 font-serif text-sm">850 TL üzeri kargo bedava</p>
            </div>
          </div>

          {/* Call to Action */}
          <div className="space-y-8">
            <button
              onClick={handleViewCollection}
              className="btn-lux"
            >
              Koleksiyonu Keşfet
            </button>
          
            <div className="flex items-center justify-center space-x-8 text-sm text-white/40 font-serif tracking-widest">
              <span>Orjinal Ürünler</span>
              <div className="w-px h-4 bg-white/20" />
              <span>DÜNYA ÇAPINDA KARGO</span>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Products Section */}
      <section className="relative py-24 px-8 bg-black/20">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl lg:text-5xl font-serif text-white/95 tracking-wide mb-4">
              Öne Çıkan Ürünler
            </h2>
            <div className="w-16 h-px bg-gradient-to-r from-transparent via-amber-300/60 to-transparent mx-auto mb-6" />
            <p className="text-lg text-white/70 font-serif font-light">
              En seçkin styleofcarmen parçaları
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {products.slice(0, 6).map((product) => (
              <div
                key={product.id}
                onClick={() => handleProductClick(product)}
                className="group cursor-pointer bg-white/5 backdrop-blur-sm rounded-lg p-4 hover:bg-white/10 transition-all duration-300"
              >
                <div className="relative overflow-hidden rounded-lg mb-4">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-64 object-cover transition-transform duration-700 group-hover:scale-105"
                    onError={(e) => {
                      e.currentTarget.src = 'https://via.placeholder.com/400x400/333/666?text=styleofcarmen';
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      addToCart(product.id);
                    }}
                    className="absolute bottom-4 left-4 right-4 bg-amber-300/90 hover:bg-amber-300 text-black font-serif py-2 px-4 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-2 group-hover:translate-y-0"
                  >
                    Sepete Ekle
                  </button>
                </div>
                
                <div className="space-y-2">
                  <h3 className="text-lg font-serif text-white/90 group-hover:text-amber-300 transition-colors duration-300 line-clamp-2">
                    {product.name}
                  </h3>
                  <p className="text-amber-300 font-serif text-lg">
                    {typeof product.price === 'number' ? formatPriceTry(product.price) : product.price}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="text-center mt-12">
            <button
              onClick={handleViewCollection}
              className="text-amber-300/80 hover:text-amber-200 font-serif tracking-wide transition-colors duration-300"
            >
              Tüm Koleksiyonu Gör →
            </button>
          </div>
        </div>
      </section>
    </main>
  );

  const renderProductGrid = () => {
    return (
      <main className="relative z-30 pt-32 pb-16 px-8">
        <div className="max-w-7xl mx-auto">
          {/* Section Header */}
          <div className="text-center mb-16">
            <h1 className="text-3xl lg:text-4xl font-serif text-white/95 tracking-wide mb-2">
              {searchOpen && searchQuery.trim() ? 'Arama Sonuçları' : getSectionLabel(activeSection)}
            </h1>
            <div className="w-16 h-px bg-gradient-to-r from-transparent via-amber-300/60 to-transparent mx-auto mb-6" />
            <p className="text-base text-white/70 font-serif font-light max-w-2xl mx-auto">
              {searchOpen && searchQuery.trim()
                ? `"${searchQuery}" için ${displayedProducts.length} sonuç`
                : `styleofcarmen seçkisini keşfedin. Sayfa ${currentPage}. ${displayedProducts.length} ürün bulundu.`}
            </p>
          </div>

          {/* Pagination */}
          {!searchOpen && availablePages.length > 1 && (
            <div className="flex items-center justify-center mb-8 gap-2">
              <button
                onClick={() => {
                  setCurrentPage(prev => {
                    const next = Math.max(prev - 1, availablePages[0]);
                    setHash(activeSection, next);
                    return next;
                  });
                }}
                disabled={currentPage === availablePages[0]}
                className={`px-3 py-2 rounded border text-sm font-serif transition-colors ${currentPage === availablePages[0] ? 'text-white/30 border-white/10' : 'text-white/70 hover:text-amber-300 border-white/20 hover:border-white/40'}`}
              >
                <ArrowLeft size={16} className="inline mr-1" /> Önceki
              </button>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {availablePages.map((p) => (
                  <button
                    key={p}
                    onClick={() => { setCurrentPage(p); setHash(activeSection, p); }}
                    className={`min-w-[2.25rem] px-3 py-2 rounded text-sm font-serif transition-all ${p === currentPage ? 'bg-amber-300 text-black' : 'bg-white/5 text-white/70 hover:text-amber-300'}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <button
                onClick={() => {
                  setCurrentPage(prev => {
                    const next = Math.min(prev + 1, availablePages[availablePages.length - 1]);
                    setHash(activeSection, next);
                    return next;
                  });
                }}
                disabled={currentPage === availablePages[availablePages.length - 1]}
                className={`px-3 py-2 rounded border text-sm font-serif transition-colors ${currentPage === availablePages[availablePages.length - 1] ? 'text-white/30 border-white/10' : 'text-white/70 hover:text-amber-300 border-white/20 hover:border-white/40'}`}
              >
                Sonraki <ArrowRight size={16} className="inline ml-1" />
              </button>
            </div>
          )}

          {/* Product Grid */}
          <div key={`${normalizedActive}-${currentPage}`} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {displayedProducts.map((product) => (
              <div
                key={`${normalizedActive}-${currentPage}-${product.id}`}
                onClick={() => handleProductClick(product)}
                className="group cursor-pointer bg-white/5 backdrop-blur-sm rounded-lg p-4 hover:bg-white/10 transition-all duration-300"
              >
                <div className="relative overflow-hidden rounded-lg mb-4">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="w-full h-80 object-cover transition-transform duration-700 group-hover:scale-105"
                    onError={(e) => {
                      e.currentTarget.src = 'https://via.placeholder.com/400x400/333/666?text=styleofcarmen';
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  
                  {/* Favorite Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(product.id);
                    }}
                    className="absolute top-4 right-4 p-2 bg-black/20 backdrop-blur-sm rounded-full opacity-0 group-hover:opacity-100 transition-all duration-300 hover:bg-black/40"
                  >
                    <Heart 
                      size={16} 
                      className={`${favorites.includes(product.id) ? 'fill-amber-300 text-amber-300' : 'text-white'} transition-colors duration-200`}
                    />
                  </button>

                  {/* Add to Cart Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      addToCart(product.id);
                    }}
                    className="absolute bottom-4 left-4 right-4 bg-amber-300/90 hover:bg-amber-300 text-black font-serif py-2 px-4 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-300 transform translate-y-2 group-hover:translate-y-0"
                  >
                    Sepete Ekle
                  </button>
                </div>
                
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-amber-300/60 text-xs font-serif uppercase tracking-wider">
                      {product.category}
                    </span>
                    <div className="flex space-x-1">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} size={14} className="fill-amber-300 text-amber-300" />
                      ))}
                    </div>
                  </div>
                  <h3 className="text-lg font-serif text-white/90 group-hover:text-amber-300 transition-colors duration-300 line-clamp-2">
                    {product.name}
                  </h3>
                  <p className="text-amber-300 font-serif text-lg">
                    {typeof product.price === 'number' ? formatPriceTry(product.price) : product.price}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="text-white/60 text-xs font-serif"></span>
                    <span className="text-white/100 text-xs font-serif">
                      {product.category === 'new-collection' ? 'Yeni' : 
                       product.category === 'altin-kaplama-vip' ? 'VIP' : 
                       product.category.includes('erkek') ? 'Erkek' : 'Kadın'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* No Products Message */}
          {displayedProducts.length === 0 && (
            <div className="text-center py-16">
              <p className="text-white/60 font-serif text-lg">
                {searchQuery ? `"${searchQuery}" için ürün bulunamadı.` : 'Bu kategoride henüz ürün bulunmuyor.'}
              </p>
            </div>
          )}
        </div>
      </main>
    );
  };

  const renderProductDetail = () => {
    if (!selectedProduct) return null;

    return (
      <main className="relative z-30 pt-32 pb-24 px-8">
        <div className="max-w-7xl mx-auto">
          {/* Back Button */}
          <button
            onClick={handleBackToProducts}
            className="flex items-center space-x-2 text-white/60 hover:text-amber-300 transition-colors duration-300 mb-8 group"
          >
            <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform duration-300" />
            <span className="font-serif">Geri: {getSectionLabel(activeSection)}</span>
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
            {/* Left: Image */}
            <div className="space-y-6">
              <div className="relative">
                <img src={selectedProduct.image} alt={selectedProduct.name} className="w-full h-96 lg:h-[520px] object-cover rounded-lg shadow-2xl" />
              </div>
            </div>

            {/* Right: Info */}
            <div className="space-y-6">
              <div className="space-y-3">
                <h1 className="text-3xl lg:text-4xl font-serif text-white/95">{selectedProduct.name}</h1>
                <div className="text-2xl text-amber-300/90 font-serif">{selectedProduct.price}</div>
                <div className="text-white/60 text-sm">Stok Kodu : <span className="text-white/80">{selectedProduct.id.slice(0,8).toUpperCase()}</span></div>
                <div className="inline-flex items-center gap-2 text-xs text-white/50 bg-white/5 px-3 py-1 rounded">Bugün, {Math.max(5, (selectedProduct.name.length % 20) + 3)} kere incelendi.</div>
              </div>

              {/* Quantity + Add to cart */}
              <div className="flex items-center gap-4">
                <div className="inline-flex items-center border border-white/20 rounded">
                  <button className="px-3 py-2 text-white/70 hover:text-amber-300" onClick={() => setDetailQty(q => Math.max(1, q-1))}>-</button>
                  <div className="px-4 py-2 min-w-[3rem] text-center text-white/90">{detailQty}</div>
                  <button className="px-3 py-2 text-white/70 hover:text-amber-300" onClick={() => setDetailQty(q => q+1)}>+</button>
                </div>
                <button onClick={() => { for (let i=0;i<detailQty;i++) addToCart(selectedProduct.id); }} className="flex-1 bg-amber-300/90 hover:bg-amber-300 text-black font-serif py-3 px-6 rounded-lg transition-colors">Sepete Ekle</button>
              </div>

              {/* Icons row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center gap-3 bg-white/5 rounded p-4"><span className="text-2xl">🚚</span><div><div className="text-white/80 text-sm">750₺ üzeri Ücretsiz Kargo</div></div></div>
                <div className="flex items-center gap-3 bg-white/5 rounded p-4"><span className="text-2xl">📦</span><div><div className="text-white/80 text-sm">Hızlı Kargo Gönderimi</div></div></div>
                <div className="flex items-center gap-3 bg-white/5 rounded p-4"><span className="text-2xl">🔒</span><div><div className="text-white/80 text-sm">Güvenilir Alışveriş</div></div></div>
              </div>

              {/* Description accordion */}
              <details open className="bg-white/5 rounded p-4">
                <summary className="cursor-pointer text-white/90 font-serif">Açıklama</summary>
                <p className="mt-3 text-white/70 text-sm">{selectedProduct.description || 'Ürün açıklaması yakında eklenecektir.'}</p>
              </details>
              <details className="bg-white/5 rounded p-4">
                <summary className="cursor-pointer text-white/90 font-serif">Ürün Bilgileri</summary>
                <div className="mt-3 space-y-2 text-sm text-white/70">
                  {Object.entries(selectedProduct.details).map(([k,v]) => (
                    <div key={k} className="flex justify-between border-b border-white/10 py-2"><span>{k}</span><span className="text-white/80">{v}</span></div>
                  ))}
                </div>
              </details>
              <details className="bg-white/5 rounded p-4">
                <summary className="cursor-pointer text-white/90 font-serif">Taksitler</summary>
                <p className="mt-3 text-white/60 text-sm">Kredi kartına taksit seçenekleri ödeme adımında görüntülenecektir.</p>
              </details>
              <details className="bg-white/5 rounded p-4">
                <summary className="cursor-pointer text-white/90 font-serif">Yorumlar</summary>
                <p className="mt-3 text-white/60 text-sm">İlk yorumu sen yaz.</p>
              </details>

              {/* Share */}
              <div className="flex items-center gap-4 text-sm text-white/60">
                <button className="hover:text-amber-300" onClick={() => { navigator.clipboard.writeText(window.location.href); }}>🔗 Bağlantıyı Kopyala</button>
                <a className="hover:text-amber-300" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(selectedProduct.name + ' - ' + window.location.href)}`}>🟢 WhatsApp</a>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  };

  const renderJournalPage = () => (
    <main className="relative z-30 pt-32 pb-16 px-8">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-16">
          <h1 className="text-4xl lg:text-5xl font-serif text-white/95 tracking-wide mb-4">
            Günlük
          </h1>
          <div className="w-16 h-px bg-gradient-to-r from-transparent via-amber-300/60 to-transparent mx-auto mb-6" />
          <p className="text-lg text-white/70 font-serif font-light">
            Ustalık, ilham ve ince mücevher sanatının hikâyeleri.
          </p>
        </div>

        <div className="space-y-16">
          {/* Featured Article */}
          <article className="group cursor-pointer">
            <div className="relative overflow-hidden rounded-lg mb-6">
              <img
                src="https://images.pexels.com/photos/1191531/pexels-photo-1191531.jpeg"
                alt="Kolombiya Zümrütlerinin Sanatı"
                className="w-full h-64 object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            </div>
            <div className="space-y-4">
              <h2 className="text-2xl font-serif text-white/90 group-hover:text-amber-300 transition-colors duration-300">
                Kolombiya Zümrütlerinin Sanatı
              </h2>
              <p className="text-white/60 font-serif leading-relaxed">
                Kolombiya dağlarının derinliklerinde, yüzyıllardır insanlığı büyüleyen hazineler saklıdır. 
                Usta zanaatkârlarımız her bir zümrüdü tek tek seçmek için bu kutsal madenlere yolculuk eder; 
                koleksiyonlarımıza yalnızca en seçkin taşların girmesini sağlar.
              </p>
              <div className="flex items-center space-x-4 text-xs text-white/40 font-serif tracking-widest">
                <span></span>
                <div className="w-px h-4 bg-white/20" />
                <span>USTALIK</span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </main>
  );

  const PAGE_CONTENT: Record<string, {title: string; content: string}> = {
    'kvkk-metni': { title: 'KVKK Metni', content: 'Kişisel verilerin korunması aydınlatma metni... (içerik bu alana entegre edilebilir).' },
    'gizlilik-sozlesmesi': { title: 'Gizlilik Sözleşmesi', content: 'Gizlilik politikası ve veri güvenliği...' },
    'mesafeli-satis-sozlesmesi': { title: 'Mesafeli Satış Sözleşmesi', content: 'Mesafeli satış sözleşmesi hükümleri...' },
    'uyelik-sozlesmesi': { title: 'Üyelik Sözleşmesi', content: 'Üyelik şartları ve yükümlülükler...' },
    'elektronik-ticaret-ileti-onayi': { title: 'Elektronik Ticaret İleti Onayı', content: 'Ticari iletiler onay metni...' },
    'iptal-ve-iade-kosullari': { title: 'İptal ve İade Koşulları', content: 'İptal ve iade süreçleri...' },
    'cerez-politikasi': { title: 'Çerez Politikası', content: 'Çerezlerin kullanımı ve yönetimi...' },
  };

  const renderStaticPage = (slug: string) => {
    const data = PAGE_CONTENT[slug];
    if (!data) return null;
    return (
      <main className="relative z-30 pt-32 pb-24 px-8">
        <div className="max-w-5xl mx-auto">
          <h1 className="text-3xl lg:text-4xl font-serif text-white/95 mb-6">{data.title}</h1>
          <article className="prose prose-invert max-w-none text-white/80 bg-white/5 border border-white/10 rounded-lg p-6 leading-7">
            <p className="whitespace-pre-wrap">{data.content}</p>
          </article>
        </div>
      </main>
    );
  };

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-900 text-white overflow-x-hidden marble-texture luxury-bg">
      {/* Floating Triangles Animation Background - Global */}
      <div className="floating-triangles">
        <div className="triangle" style={{ borderTopColor: 'hsla(45, 100%, 60%, 0.9)' }}></div>
        <div className="triangle" style={{ borderTopColor: 'hsla(160, 100%, 60%, 0.9)' }}></div>
        <div className="triangle" style={{ borderTopColor: 'hsla(30, 100%, 60%, 0.9)' }}></div>
        <div className="triangle" style={{ borderTopColor: 'hsla(180, 100%, 60%, 0.9)' }}></div>
        <div className="triangle" style={{ borderTopColor: 'hsla(280, 100%, 60%, 0.9)' }}></div>
      </div>
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-black/20 backdrop-blur-md border-b border-white/10 shadow-lg">
      <nav className="relative z-50 flex justify-between items-center p-4 lg:p-6">
        <div className="flex items-center space-x-16">
            <button 
              onClick={() => handleNavClick('home')}
              className="cursor-pointer group"
              aria-label="styleofcarmen anasayfa"
            >
              <img
                src="https://www.styleofcarmen.com/uploads/logo2.png"
                alt="Styleofcarmen"
                className="h-8 md:h-10 lg:h-14 opacity-100 group-hover:opacity-100 transition-all duration-300 glow-white logo-white"
              />
            </button>
          <div className="hidden lg:flex space-x-12 text-sm font-serif tracking-wide">
              {navItems.map(({ key, label }) => (
              <button
                  key={key}
                  onClick={() => handleNavClick(key)}
                  onMouseEnter={() => setHoveredNav(key)}
                onMouseLeave={() => setHoveredNav(null)}
                className={`text-white/70 hover:text-amber-300 transition-all duration-500 relative cursor-pointer ${
                    hoveredNav === key || activeSection === key ? 'text-amber-300' : ''
                  }`}
              >
                {label}
                <div className={`absolute -bottom-1 left-0 h-px bg-amber-300 transition-all duration-500 ${
                    hoveredNav === key || activeSection === key ? 'w-full' : 'w-0'
                  }`} />
              </button>
            ))}
          </div>
        </div>
        
        <div className="flex items-center space-x-8">
            <a href="https://wa.me/905555555555" target="_blank" rel="noreferrer" className="text-green-400/80 hover:text-green-300 transition-all duration-300 p-2 cursor-pointer hidden sm:inline-flex items-center gap-2">
              <Phone size={18} strokeWidth={1} />
              <span className="font-serif">WhatsApp</span>
            </a>
          <button
            onClick={handleSearch}
            className="text-white/60 hover:text-amber-300 transition-all duration-300 p-2 cursor-pointer"
          >
            <Search size={20} strokeWidth={1} />
          </button>
          <button
            onClick={handleUserAccount}
            className="text-white/60 hover:text-amber-300 transition-all duration-300 p-2 cursor-pointer"
          >
            <User size={20} strokeWidth={1} />
          </button>
          <button
            onClick={handleShoppingBag}
              className="relative text-white/60 hover:text-amber-300 transition-all duration-300 p-2 cursor-pointer"
          >
            <ShoppingBag size={20} strokeWidth={1} />
              {cartItemCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-amber-300 text-black text-[10px] px-1.5 py-0.5 rounded-full font-semibold">{cartItemCount}</span>
              )}
          </button>
          <button
            onClick={toggleMobileMenu}
            className="lg:hidden text-white/60 hover:text-amber-300 transition-all duration-300 cursor-pointer"
          >
            <Menu size={24} strokeWidth={1} />
          </button>
        </div>
        </nav>

        {/* Search Bar */}
        {searchOpen && (
          <div className="px-4 lg:px-6 pb-4">
            <form className="relative" onSubmit={(e)=>{e.preventDefault(); window.scrollTo({top:0, behavior:'smooth'});}}>
              <input
                type="text"
                placeholder="Ürün ara..."
                className="w-full bg-transparent border-b border-amber-300/30 text-white text-2xl font-serif py-4 px-0 focus:outline-none focus:border-amber-300 transition-all duration-500"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="button"
                onClick={handleSearch}
                className="absolute right-0 top-1/2 transform -translate-y-1/2 text-white/60 hover:text-amber-300 transition-colors duration-300"
              >
                <X size={24} strokeWidth={1} />
              </button>
            </form>
          </div>
        )}

        {/* Mobile Menu */}
        {menuOpen && (
          <div className="lg:hidden px-4 pb-4">
            <div className="space-y-4">
              {navItems.map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => handleNavClick(key)}
                  className={`block w-full text-left text-white/70 hover:text-amber-300 transition-colors duration-300 font-serif ${
                    activeSection === key ? 'text-amber-300' : ''
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm">
          <div className="absolute right-0 top-0 h-full w-96 bg-gray-900/95 backdrop-blur-md border-l border-white/10 p-8">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-2xl font-serif text-white/90">Sepet</h2>
                <button
                onClick={() => setCartOpen(false)}
                className="text-white/60 hover:text-amber-300 transition-colors duration-300"
                >
                <X size={24} strokeWidth={1} />
                </button>
              </div>
            <div className="space-y-4">
              {cartItemCount === 0 && (
                <p className="text-white/60">Sepetiniz boş.</p>
              )}
              {cartItems.map((item) => (
                <div key={item.id} className="flex items-center gap-4 border-b border-white/10 pb-4">
                  <img src={item.image} alt={item.name} className="w-16 h-16 object-cover rounded" />
                  <div className="flex-1">
                    <p className="text-white/80 font-serif text-sm">{item.name}</p>
                    <p className="text-amber-300 text-sm">{typeof item.price === 'number' ? formatPriceTry(item.price) : item.price}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => removeFromCart(item.id)} className="text-white/50 hover:text-red-400 text-sm">
                      <Minus size={14} />
                    </button>
                    <span className="text-white/70">{cart[item.id] || 0}</span>
                    <button onClick={() => addToCart(item.id)} className="text-white/50 hover:text-amber-300 text-sm">
                      <Plus size={14} />
                    </button>
                </div>
            </div>
              ))}
            </div>
            <div className="mt-6 flex items-center justify-between">
              <span className="text-white/70">Toplam</span>
              <span className="text-amber-300 font-semibold">
                {formatPriceTry(cartTotal)}
              </span>
            </div>
            <div className="mt-6 space-y-3">
              <button className="w-full bg-amber-300/10 hover:bg-amber-300/20 text-amber-300 border border-amber-300/30 hover:border-amber-300/50 py-3 px-6 rounded-lg font-serif tracking-wide transition-all duration-300">
                Sepeti Onayla
              </button>
              <a
                href={`https://wa.me/905555555555?text=Merhaba, sepetimdeki ürünler hakkında bilgi almak istiyorum. Toplam: ${formatPriceTry(cartTotal)}`}
                target="_blank"
                rel="noreferrer"
                className="block w-full bg-green-600/20 hover:bg-green-600/30 text-green-400 border border-green-400/30 hover:border-green-400/50 py-3 px-6 rounded-lg font-serif tracking-wide transition-all duration-300 text-center"
              >
                WhatsApp ile Sipariş Ver
              </a>
            </div>
          </div>
          </div>
      )}

      {/* Cart Login Gate */}
      {cartGateOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center">
          <div className="w-full max-w-md bg-gray-900/95 border border-white/10 rounded-lg p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-white/90 font-serif">Sepet</h3>
              <button className="text-white/60 hover:text-amber-300" onClick={()=>setCartGateOpen(false)}><X size={18}/></button>
            </div>
            <p className="text-white/70 mb-4">Sepetinizi görüntülemek için giriş yapmanız lazım.</p>
            <button className="w-full bg-amber-300/90 hover:bg-amber-300 text-black rounded px-3 py-2 font-serif" onClick={()=>{setCartGateOpen(false); setAuthOpen(true); setAuthMode('login');}}>Giriş Yap</button>
          </div>
        </div>
      )}

      {/* Main Content */}
      {showProductDetails && selectedProduct ? (
        renderProductDetail()
      ) : activeSection === 'journal' ? (
        renderJournalPage()
      ) : activeSection.startsWith('page:') ? (
        renderStaticPage(activeSection.replace('page:',''))
      ) : activeSection === 'home' ? (
        renderHomePage()
      ) : (
        renderProductGrid()
      )}

      {/* Global Footer - always visible */}
      <footer className="mt-20 border-t border-white/10 bg-white/5">
        <div className="max-w-7xl mx-auto px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-10">
          <div>
            <h3 className="text-white/90 font-serif mb-4">Bilgilendirme</h3>
            <ul className="space-y-2 text-white/60 text-sm">
              <li><a href="#/p/kvkk-metni" onClick={(e)=>{e.preventDefault();openStatic('kvkk-metni');}} className="hover:text-amber-300">KVKK Metni</a></li>
              <li><a href="#/p/gizlilik-sozlesmesi" onClick={(e)=>{e.preventDefault();openStatic('gizlilik-sozlesmesi');}} className="hover:text-amber-300">Gizlilik Sözleşmesi</a></li>
              <li><a href="#/p/mesafeli-satis-sozlesmesi" onClick={(e)=>{e.preventDefault();openStatic('mesafeli-satis-sozlesmesi');}} className="hover:text-amber-300">Mesafeli Satış Sözleşmesi</a></li>
              <li><a href="#/p/uyelik-sozlesmesi" onClick={(e)=>{e.preventDefault();openStatic('uyelik-sozlesmesi');}} className="hover:text-amber-300">Üyelik Sözleşmesi</a></li>
              <li><a href="#/p/elektronik-ticaret-ileti-onayi" onClick={(e)=>{e.preventDefault();openStatic('elektronik-ticaret-ileti-onayi');}} className="hover:text-amber-300">Elektronik Ticaret İleti Onayı</a></li>
              <li><a href="#/p/iptal-ve-iade-kosullari" onClick={(e)=>{e.preventDefault();openStatic('iptal-ve-iade-kosullari');}} className="hover:text-amber-300">İptal ve İade Koşulları</a></li>
              <li><a href="#/p/cerez-politikasi" onClick={(e)=>{e.preventDefault();openStatic('cerez-politikasi');}} className="hover:text-amber-300">Çerez Politikası</a></li>
            </ul>
          </div>
          <div>
            <h3 className="text-white/90 font-serif mb-4">Sayfalar</h3>
            <ul className="space-y-2 text-white/60 text-sm">
              <li><button onClick={()=>handleNavClick('home')}>Anasayfa</button></li>
              <li><button onClick={()=>{setAuthOpen(true);setAuthMode('register');}}>Kayıt Ol</button></li>
              <li><button onClick={()=>{setAuthOpen(true);setAuthMode('login');}}>Giriş Yap</button></li>
              <li>Hesabım</li>
              <li>Sepet</li>
            </ul>
          </div>
          <div>
            <h3 className="text-white/90 font-serif mb-4">Etbis</h3>
            <div className="w-28 h-28 bg-white rounded grid place-items-center text-black text-xs">ETBİS</div>
            <h3 className="text-white/90 font-serif mb-4 mt-6">Sosyal Medya</h3>
            <div className="flex items-center gap-3 text-xl">
              <a className="hover:text-amber-300" href="#">📷</a>
              <a className="hover:text-amber-300" href="#">📘</a>
            </div>
          </div>
          <div>
            <h3 className="text-white/90 font-serif mb-4">Abone Ol</h3>
            <p className="text-white/60 text-sm mb-3">Kampanya ve duyurulardan haberdar olabilirsiniz</p>
            <form className="space-y-3" onSubmit={(e)=>{e.preventDefault(); const fd=new FormData(e.currentTarget as HTMLFormElement); localStorage.setItem('newsletter', JSON.stringify({name:fd.get('name'), email:fd.get('email')})); }}>
              <input name="name" placeholder="Ad Soyad" className="w-full bg-black/20 border border-white/20 rounded px-3 py-2 text-sm" />
              <input name="email" type="email" placeholder="E-Posta" className="w-full bg-black/20 border border-white/20 rounded px-3 py-2 text-sm" />
              <button className="w-full bg-amber-300/90 hover:bg-amber-300 text-black rounded px-3 py-2 font-serif">Abone Ol</button>
            </form>
          </div>
        </div>
        <div className="text-center text-white/50 text-sm pb-8">www.styleofcarmen.com © 2025 Tüm Hakları Saklıdır.</div>
      </footer>

      {/* Auth Modal */}
      {authOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm grid place-items-center">
          <div className="w-full max-w-md bg-gray-900/95 border border-white/10 rounded-lg p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-white/90 font-serif">{authMode === 'login' ? 'Giriş Yap' : 'Kayıt Ol'}</h3>
              <button className="text-white/60 hover:text-amber-300" onClick={()=>setAuthOpen(false)}><X size={18}/></button>
            </div>
            <div className="flex gap-2 mb-4">
              <button onClick={()=>setAuthMode('login')} className={`flex-1 py-2 rounded ${authMode==='login'?'bg-amber-300 text-black':'bg-white/5 text-white/70'}`}>Giriş</button>
              <button onClick={()=>setAuthMode('register')} className={`flex-1 py-2 rounded ${authMode==='register'?'bg-amber-300 text-black':'bg-white/5 text-white/70'}`}>Kayıt</button>
            </div>
            <form onSubmit={(e)=>{e.preventDefault(); const fd=new FormData(e.currentTarget as HTMLFormElement); const email=String(fd.get('email')||''); const pass=String(fd.get('password')||''); if(authMode==='register'){ const name=String(fd.get('name')||''); const surname=String(fd.get('surname')||''); const phone=String(fd.get('phone')||''); localStorage.setItem('user:'+email, pass); localStorage.setItem('profile:'+email, JSON.stringify({name,surname,phone})); localStorage.setItem('authUser', email); setIsAuthenticated(true);} else { const ok=localStorage.getItem('user:'+email)===pass; if(ok){ localStorage.setItem('authUser', email); setIsAuthenticated(true);} else { alert('Hatalı bilgi'); return;} } setAuthOpen(false);}} className="space-y-3">
              {authMode==='register' ? (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input name="name" placeholder="Ad" className="w-full bg-black/20 border border-white/20 rounded px-3 py-2 text-sm" />
                    <input name="surname" placeholder="Soyad" className="w-full bg-black/20 border border-white/20 rounded px-3 py-2 text-sm" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input required name="email" type="email" placeholder="E-Posta" className="w-full bg-black/20 border border-white/20 rounded px-3 py-2 text-sm" />
                    <input name="phone" placeholder="+90 (5XX) XXX XXXX" className="w-full bg-black/20 border border-white/20 rounded px-3 py-2 text-sm" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input required name="password" type="password" placeholder="Şifre" className="w-full bg-black/20 border border-white/20 rounded px-3 py-2 text-sm" />
                    <input required name="password2" type="password" placeholder="Şifre Tekrar" className="w-full bg-black/20 border border-white/20 rounded px-3 py-2 text-sm" />
                  </div>
                  <div className="text-white/60 text-xs space-y-2">
                    <label className="flex items-center gap-2"><input type="checkbox" required className="accent-amber-300"/> Üyelik Sözleşmesi'ni kabul ediyorum.</label>
                    <label className="flex items-center gap-2"><input type="checkbox" required className="accent-amber-300"/> KVKK Aydınlatma Metni'ni kabul ediyorum.</label>
                    <label className="flex items-center gap-2"><input type="checkbox" required className="accent-amber-300"/> Elektronik Ticaret İleti Onayı Metni'ni kabul ediyorum.</label>
                  </div>
                </>
              ) : (
                <>
                  <input required name="email" type="email" placeholder="E-Posta" className="w-full bg-black/20 border border-white/20 rounded px-3 py-2 text-sm" />
                  <input required name="password" type="password" placeholder="Şifre" className="w-full bg-black/20 border border-white/20 rounded px-3 py-2 text-sm" />
                </>
              )}
              <button className="w-full bg-amber-300/90 hover:bg-amber-300 text-black rounded px-3 py-2 font-serif">{authMode==='login'?'Giriş Yap':'Kayıt Ol'}</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;