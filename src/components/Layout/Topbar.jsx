// src/components/Layout/Topbar.jsx
import { Link, useNavigate } from "react-router-dom";
import { useSite } from "../../context/SiteContext";
import { 
    FiMail, 
    FiPhone, 
    FiHelpCircle, 
    FiUser, 
    FiLogIn, 
    FiUserPlus,
    FiSearch,
    FiShoppingBag,
    FiHeart,
    FiMenu
} from "react-icons/fi";
import { useState, useEffect, useRef } from "react";

const Topbar = () => {
    const navigate = useNavigate();
    const { siteInfo } = useSite();
    const [user, setUser] = useState(null);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const searchInputRef = useRef(null);
    
    const sitePhone = siteInfo?.sitePhone || "+94 77 061 6154";
    const siteEmail = siteInfo?.siteEmail || "support@zamed.com";
    const siteName = siteInfo?.siteName || "Zamed";

    // Load user
    useEffect(() => {
        const userData = localStorage.getItem('user');
        if (userData) {
            try {
                setUser(JSON.parse(userData));
            } catch (e) {
                setUser(null);
            }
        }
        
        const handleAuthChange = () => {
            const updatedUser = localStorage.getItem('user');
            if (updatedUser) {
                try {
                    setUser(JSON.parse(updatedUser));
                } catch (e) {
                    setUser(null);
                }
            } else {
                setUser(null);
            }
        };
        
        window.addEventListener('authChanged', handleAuthChange);
        window.addEventListener('userUpdated', handleAuthChange);
        window.addEventListener('profileUpdated', handleAuthChange);
        
        return () => {
            window.removeEventListener('authChanged', handleAuthChange);
            window.removeEventListener('userUpdated', handleAuthChange);
            window.removeEventListener('profileUpdated', handleAuthChange);
        };
    }, []);

    // Focus search input when opened
    useEffect(() => {
        if (isSearchOpen && searchInputRef.current) {
            setTimeout(() => {
                searchInputRef.current?.focus();
            }, 100);
        }
    }, [isSearchOpen]);

    const scrollToFooter = () => {
        const footer = document.querySelector('footer');
        if (footer) {
            footer.scrollIntoView({ 
                behavior: 'smooth',
                block: 'start'
            });
        } else {
            window.scrollTo({
                top: document.documentElement.scrollHeight,
                behavior: 'smooth'
            });
        }
    };

    const handleSearch = (e) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
            setIsSearchOpen(false);
            setSearchQuery("");
        }
    };

    const toggleMobileMenu = () => {
        setIsMobileMenuOpen(!isMobileMenuOpen);
    };

    return (
        <>
            {/* Absolute positioning - overlays hero without pushing content */}
            <div className="absolute top-0 left-0 right-0 z-50 pointer-events-none">
                {/* Blurred glass background */}
                <div className="absolute inset-0 bg-black/30 backdrop-blur-md pointer-events-none" />
                
                {/* Bottom gradient fade */}
                <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-b from-black/30 to-transparent pointer-events-none" />
                
                {/* Content - pointer-events-auto so buttons work */}
                <div className="relative z-10 container mx-auto px-3 sm:px-4 pointer-events-auto">
                    <div className="flex flex-wrap items-center justify-between py-2 sm:py-2.5 gap-1">
                        
                        {/* Left Section - Site Name */}
                        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                            <Link 
                                to="/" 
                                className="flex items-center gap-2 text-white hover:text-white/80 transition-colors"
                            >
                                <span className="text-sm sm:text-base md:text-lg font-bold tracking-wider text-white drop-shadow-lg">
                                    {siteName}
                                </span>
                            </Link>
                        </div>

                        {/* Middle Section - Search (Desktop only) */}
                        <div className="hidden md:flex flex-1 max-w-md mx-4">
                            <form onSubmit={handleSearch} className="w-full relative">
                                <input
                                    type="text"
                                    placeholder="Search products..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full px-4 py-1.5 text-sm bg-white/20 backdrop-blur-sm border border-white/20 rounded-full text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-transparent transition-all"
                                />
                                <button
                                    type="submit"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-white/70 hover:text-white transition-colors p-1"
                                >
                                    <FiSearch size={18} />
                                </button>
                            </form>
                        </div>

                        {/* Right Section - Navigation */}
                        <div className="flex items-center gap-1 sm:gap-2 md:gap-3 flex-shrink-0">
                            {/* Search Icon - ONLY on mobile, in the TOP BAR */}
                            <button
                                onClick={() => setIsSearchOpen(true)}
                                className="md:hidden flex items-center justify-center text-white/80 hover:text-white transition-colors p-1.5"
                                aria-label="Search"
                            >
                                <FiSearch size={18} />
                            </button>

                            {/* Contact Button - REMOVED from top bar, only in mobile menu */}
                            {/* <button 
                                onClick={scrollToFooter}
                                className="hidden sm:flex items-center gap-1 text-white/80 hover:text-white transition-colors group p-1"
                                aria-label="Contact Us"
                            >
                                <FiHelpCircle size={16} className="group-hover:scale-110 transition-transform" />
                                <span className="hidden md:inline text-xs text-white/90">Contact</span>
                            </button>
                            <span className="text-white/20 hidden sm:inline">|</span> */}
                            
                            {/* Wishlist Icon */}
                            <Link 
                                to="/wishlist" 
                                className="flex items-center text-white/80 hover:text-white transition-colors p-1"
                                aria-label="Wishlist"
                            >
                                <FiHeart size={16} />
                                <span className="hidden md:inline text-xs ml-1 text-white/90">Wishlist</span>
                            </Link>
                            
                            <span className="text-white/20 hidden md:inline">|</span>
                            
                            {/* User Authentication */}
                            {user ? (
                                <Link 
                                    to="/profile" 
                                    className="flex items-center gap-1 text-white/80 hover:text-white transition-colors p-1"
                                >
                                    <FiUser size={16} />
                                    <span className="hidden md:inline text-xs text-white/90">Profile</span>
                                </Link>
                            ) : (
                                <>
                                    <Link 
                                        to="/login" 
                                        className="flex items-center gap-1 text-white/80 hover:text-white transition-colors p-1"
                                    >
                                        <FiLogIn size={16} />
                                        <span className="hidden md:inline text-xs text-white/90">Login</span>
                                    </Link>
                                    <span className="text-white/20 hidden md:inline">|</span>
                                    <Link 
                                        to="/register" 
                                        className="hidden md:flex items-center gap-1 text-white/80 hover:text-white transition-colors p-1"
                                    >
                                        <FiUserPlus size={16} />
                                        <span className="text-xs text-white/90">Register</span>
                                    </Link>
                                </>
                            )}
                            
                            {/* Cart Icon */}
                            <Link 
                                to="/cart" 
                                className="flex items-center text-white/80 hover:text-white transition-colors p-1 relative"
                                aria-label="Cart"
                            >
                                <FiShoppingBag size={18} />
                            </Link>

                            {/* Mobile Menu Toggle */}
                            <button
                                onClick={toggleMobileMenu}
                                className="lg:hidden flex items-center justify-center text-white/80 hover:text-white transition-colors p-1 ml-1"
                                aria-label="Menu"
                            >
                                <FiMenu size={22} />
                            </button>
                        </div>
                    </div>

                    {/* Mobile Search Bar - Slides down when search icon clicked */}
                    {isSearchOpen && (
                        <div className="md:hidden py-2 animate-slideDown">
                            <form onSubmit={handleSearch} className="relative">
                                <input
                                    ref={searchInputRef}
                                    type="text"
                                    placeholder="Search products..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full px-4 py-2.5 text-sm bg-white/20 backdrop-blur-sm border border-white/30 rounded-xl text-white placeholder-white/70 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-transparent transition-all"
                                />
                                <button
                                    type="submit"
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/70 hover:text-white transition-colors p-1"
                                >
                                    <FiSearch size={20} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsSearchOpen(false)}
                                    className="absolute right-12 top-1/2 -translate-y-1/2 text-white/50 hover:text-white transition-colors p-1"
                                >
                                    ✕
                                </button>
                            </form>
                        </div>
                    )}
                </div>
            </div>

            {/* Mobile Menu Overlay */}
            {isMobileMenuOpen && (
                <div 
                    className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
                    onClick={toggleMobileMenu}
                >
                    <div 
                        className="absolute top-0 right-0 w-64 h-full bg-white/95 backdrop-blur-md shadow-2xl animate-slideInRight"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="p-4 border-b border-gray-100">
                            <div className="flex items-center justify-between">
                                <span className="text-lg font-bold text-gray-800">{siteName}</span>
                                <button
                                    onClick={toggleMobileMenu}
                                    className="text-gray-500 hover:text-gray-700 p-1"
                                >
                                    ✕
                                </button>
                            </div>
                        </div>
                        
                        <div className="p-4 space-y-3">
                            {/* User Info */}
                            {user && (
                                <div className="pb-3 border-b border-gray-100">
                                    <p className="text-sm font-medium text-gray-800">
                                        {user.firstName} {user.lastName}
                                    </p>
                                    <p className="text-xs text-gray-500">{user.email}</p>
                                </div>
                            )}
                            
                            <Link 
                                to="/" 
                                className="block py-2 text-gray-700 hover:text-[#b9853f] transition-colors"
                                onClick={toggleMobileMenu}
                            >
                                Home
                            </Link>
                            <Link 
                                to="/collections/all" 
                                className="block py-2 text-gray-700 hover:text-[#b9853f] transition-colors"
                                onClick={toggleMobileMenu}
                            >
                                Shop All
                            </Link>
                            <Link 
                                to="/collections/men" 
                                className="block py-2 text-gray-700 hover:text-[#b9853f] transition-colors"
                                onClick={toggleMobileMenu}
                            >
                                Men
                            </Link>
                            <Link 
                                to="/collections/women" 
                                className="block py-2 text-gray-700 hover:text-[#b9853f] transition-colors"
                                onClick={toggleMobileMenu}
                            >
                                Women
                            </Link>
                            <Link 
                                to="/collections/kids" 
                                className="block py-2 text-gray-700 hover:text-[#b9853f] transition-colors"
                                onClick={toggleMobileMenu}
                            >
                                Kids
                            </Link>
                            <Link 
                                to="/wishlist" 
                                className="block py-2 text-gray-700 hover:text-[#b9853f] transition-colors"
                                onClick={toggleMobileMenu}
                            >
                                Wishlist
                            </Link>
                            <Link 
                                to="/cart" 
                                className="block py-2 text-gray-700 hover:text-[#b9853f] transition-colors"
                                onClick={toggleMobileMenu}
                            >
                                Cart
                            </Link>
                            
                            {/* Contact Us - ONLY in mobile menu */}
                            <div className="pt-3 border-t border-gray-100">
                                <button
                                    onClick={() => {
                                        toggleMobileMenu();
                                        scrollToFooter();
                                    }}
                                    className="flex items-center gap-2 w-full py-2 text-gray-700 hover:text-[#b9853f] transition-colors"
                                >
                                    <FiHelpCircle size={18} />
                                    <span>Contact Us</span>
                                </button>
                            </div>
                            
                            <div className="pt-3 border-t border-gray-100">
                                {user ? (
                                    <button
                                        onClick={() => {
                                            localStorage.removeItem('token');
                                            localStorage.removeItem('user');
                                            localStorage.removeItem('auth_timestamp');
                                            setUser(null);
                                            toggleMobileMenu();
                                            window.dispatchEvent(new CustomEvent('authChanged', { 
                                                detail: { authenticated: false } 
                                            }));
                                            navigate('/');
                                        }}
                                        className="block w-full text-left py-2 text-red-600 hover:text-red-700 transition-colors"
                                    >
                                        Logout
                                    </button>
                                ) : (
                                    <>
                                        <Link 
                                            to="/login" 
                                            className="block py-2 text-gray-700 hover:text-[#b9853f] transition-colors"
                                            onClick={toggleMobileMenu}
                                        >
                                            Login
                                        </Link>
                                        <Link 
                                            to="/register" 
                                            className="block py-2 text-gray-700 hover:text-[#b9853f] transition-colors"
                                            onClick={toggleMobileMenu}
                                        >
                                            Register
                                        </Link>
                                    </>
                                )}
                            </div>
                            
                            {/* Contact Info */}
                            <div className="pt-3 border-t border-gray-100 space-y-2">
                                <a 
                                    href={`tel:${sitePhone}`} 
                                    className="flex items-center gap-2 text-sm text-gray-600 hover:text-[#b9853f] transition-colors"
                                >
                                    <FiPhone size={14} /> {sitePhone}
                                </a>
                                <a 
                                    href={`mailto:${siteEmail}`} 
                                    className="flex items-center gap-2 text-sm text-gray-600 hover:text-[#b9853f] transition-colors"
                                >
                                    <FiMail size={14} /> {siteEmail}
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* CSS Animations */}
            <style>{`
                @keyframes slideDown {
                    from {
                        opacity: 0;
                        transform: translateY(-10px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
                
                @keyframes slideInRight {
                    from {
                        transform: translateX(100%);
                    }
                    to {
                        transform: translateX(0);
                    }
                }
                
                .animate-slideDown {
                    animation: slideDown 0.3s ease-out forwards;
                }
                
                .animate-slideInRight {
                    animation: slideInRight 0.3s ease-out forwards;
                }
            `}</style>
        </>
    );
};

export default Topbar;