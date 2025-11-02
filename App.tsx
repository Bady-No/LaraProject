import React, { useState, useEffect, useCallback, createContext, useContext, useRef } from 'react';
import { Language, Direction, Listing, ParsedSearchQuery, Category, IconName } from './types';
import { CATEGORIES, MOCK_LISTINGS, UI_TEXT } from './constants';
import { parseSearchQuery } from './services/geminiService';
import { Icon } from './components/Icons';
import { supabase } from './supabaseClient';



type View = 'home' | 'allCategories' | 'searchResults';

// --- CONTEXT for Language and Geolocation ---
interface AppContextType {
    language: Language;
    direction: Direction;
    setLanguage: (lang: Language) => void;
    T: (key: keyof typeof UI_TEXT) => string;
}

const AppContext = createContext<AppContextType | null>(null);
const useAppContext = () => {
    const context = useContext(AppContext);
    if (!context) throw new Error("useAppContext must be used within an AppProvider");
    return context;
};

// --- HELPER FUNCTIONS ---
const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // Radius of the earth in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in km
};

// --- UI COMPONENTS ---

const Header: React.FC<{ onAddBusinessClick: () => void }> = ({ onAddBusinessClick }) => {
    const { language, setLanguage, T } = useAppContext();
    const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const languages: { code: Language; name: string }[] = [
        { code: 'en', name: 'English' },
        { code: 'fr', name: 'Français' },
        { code: 'ar', name: 'العربية' },
    ];
    const [isAdmin, setIsAdmin] = useState(localStorage.getItem("isAdmin") === "true");

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsLangDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <header className="bg-white shadow-md sticky top-0 z-40">
            <div className="container mx-auto px-4 py-3 flex justify-between items-center">
                <div className="flex items-center gap-2">
                    <Icon name="MapPin" className="w-8 h-8 text-larache-blue-600" />
                    <h1 className="text-2xl font-bold text-larache-blue-900">
                        Larache <span className="text-larache-ochre-600">Guide</span>
                    </h1>
                </div>
                <div className="flex items-center gap-4">
                    <button
                        onClick={onAddBusinessClick}
                        className="hidden md:inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-larache-blue-600 rounded-full hover:bg-larache-blue-700 transition-colors"
                    >
                        <Icon name="PlusCircle" className="w-5 h-5" />
                        {T('addYourBusiness')}
                    </button>
                    <div className="relative" ref={dropdownRef}>
                        <button
                            onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)}
                            className="px-4 py-2 text-sm font-semibold text-larache-blue-700 bg-larache-blue-100 rounded-full hover:bg-larache-blue-200 transition-colors flex items-center gap-1"
                        >
                            <Icon name="Globe" className="w-4 h-4" />
                            <span>{language.toUpperCase()}</span>
                            <Icon name="ChevronDown" className={`w-4 h-4 transition-transform ${isLangDropdownOpen ? 'rotate-180' : ''}`} />
                        </button>
                        {isLangDropdownOpen && (
                            <div className="absolute right-0 mt-2 w-40 bg-white rounded-md shadow-lg z-50 border animate-fade-in-fast">
                                {languages.map(lang => (
                                    <button
                                        key={lang.code}
                                        onClick={() => {
                                            setLanguage(lang.code);
                                            setIsLangDropdownOpen(false);
                                        }}
                                        className={`block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-larache-blue-50 ${language === lang.code ? 'font-bold text-larache-blue-600' : ''}`}
                                    >
                                        {lang.name}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
};

interface SearchBarProps {
    onSearch: (filters: ParsedSearchQuery) => void;
    onNearest: () => void;
}

const SearchBar: React.FC<SearchBarProps> = ({ onSearch, onNearest }) => {
    const { T, language, direction } = useAppContext();
    const [query, setQuery] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
    const searchContainerRef = useRef<HTMLDivElement>(null);

    const performSearch = useCallback(async (searchTerm: string) => {
        if (!searchTerm.trim()) return;
        setShowSuggestions(false);
        setIsLoading(true);
        setError(null);
        try {
            const parsedQuery = await parseSearchQuery(searchTerm);
            onSearch(parsedQuery);
        } catch (err) {
            setError(T('searchError'));
        } finally {
            setIsLoading(false);
        }
    }, [onSearch, T]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setQuery(value);
        setActiveSuggestionIndex(-1);

        if (value.trim().length > 1) {
            const lowerCaseValue = value.toLowerCase();
            const suggestionSet = new Set<string>();

            MOCK_LISTINGS.forEach(listing => {
                if (listing.name[language].toLowerCase().includes(lowerCaseValue)) {
                    suggestionSet.add(listing.name[language]);
                }
                listing.tags[language].forEach(tag => {
                    if (tag.toLowerCase().includes(lowerCaseValue)) {
                        suggestionSet.add(tag);
                    }
                });
            });

            CATEGORIES.forEach(category => {
                if (category.name[language].toLowerCase().includes(lowerCaseValue)) {
                    suggestionSet.add(category.name[language]);
                }
            });

            const newSuggestions = Array.from(suggestionSet).slice(0, 7);
            setSuggestions(newSuggestions);
            setShowSuggestions(newSuggestions.length > 0);
        } else {
            setShowSuggestions(false);
        }
    };

    const handleSuggestionClick = (suggestion: string) => {
        setQuery(suggestion);
        performSearch(suggestion);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            if (activeSuggestionIndex > -1 && suggestions[activeSuggestionIndex]) {
                e.preventDefault();
                handleSuggestionClick(suggestions[activeSuggestionIndex]);
            } else {
                performSearch(query);
            }
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveSuggestionIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : prev));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveSuggestionIndex(prev => (prev > 0 ? prev - 1 : 0));
        } else if (e.key === 'Escape') {
            setShowSuggestions(false);
        }
    };

    return (
        <div className="bg-larache-blue-700 p-6 md:p-8 rounded-lg shadow-xl text-white" ref={searchContainerRef}>
            <h2 className={`text-2xl md:text-3xl font-bold mb-2 text-center ${direction === 'rtl' ? 'font-cairo' : ''}`}>{T('tagline')}</h2>
            <div className="relative mt-4">
                <input
                    type="text"
                    value={query}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    placeholder={T('searchPlaceholder')}
                    className={`w-full py-3 text-lg text-gray-800 rounded-full focus:ring-4 focus:ring-larache-ochre-400 focus:outline-none transition-shadow ${direction === 'rtl' ? 'pr-12 pl-4 text-right' : 'pl-12 pr-4 text-left'}`}
                    disabled={isLoading}
                    autoComplete="off"
                />
                <Icon name="Search" className={`absolute top-1/2 -translate-y-1/2 w-6 h-6 text-gray-400 ${direction === 'rtl' ? 'right-4' : 'left-4'}`} />
                {showSuggestions && suggestions.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-lg shadow-lg z-20 border max-h-80 overflow-y-auto">
                        <ul className="divide-y divide-gray-100">
                            {suggestions.map((suggestion, index) => (
                                <li
                                    key={index}
                                    className={`px-4 py-3 cursor-pointer hover:bg-larache-blue-50 text-gray-800 ${index === activeSuggestionIndex ? 'bg-larache-blue-100' : ''}`}
                                    onClick={() => handleSuggestionClick(suggestion)}
                                    onMouseDown={(e) => e.preventDefault()} // Prevents input blur on click
                                >
                                    {suggestion}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>
            {isLoading && <p className="text-center mt-2 text-larache-blue-200">{T('loadingAI')}</p>}
            {error && <p className="text-center mt-2 text-red-300">{error}</p>}
            <div className="flex flex-col sm:flex-row gap-4 mt-4 justify-center">
                <button
                    onClick={() => performSearch(query)}
                    disabled={isLoading}
                    className="w-full sm:w-auto bg-larache-ochre-500 hover:bg-larache-ochre-600 text-larache-ochre-950 font-bold py-2 px-8 rounded-full transition-transform transform hover:scale-105 disabled:bg-gray-400"
                >
                    {T('searchButton')}
                </button>
                <button
                    onClick={onNearest}
                    className="w-full sm:w-auto bg-larache-blue-100 hover:bg-larache-blue-200 text-larache-blue-800 font-bold py-2 px-8 rounded-full transition-transform transform hover:scale-105 flex items-center justify-center gap-2"
                >
                    <Icon name="MapPin" className="w-5 h-5" />
                    {T('nearMe')}
                </button>
            </div>
        </div>
    );
};


interface CategoryGridProps {
    onCategorySelect: (categoryId: string) => void;
    limit?: number;
}

const CategoryGrid: React.FC<CategoryGridProps> = ({ onCategorySelect, limit }) => {
    const { language } = useAppContext();
    const categoriesToShow = limit ? CATEGORIES.slice(0, limit) : CATEGORIES;

    return (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
            {categoriesToShow.map(category => (
                <div
                    key={category.id}
                    onClick={() => onCategorySelect(category.id)}
                    className="flex flex-col items-center p-4 bg-white rounded-lg shadow hover:shadow-lg hover:-translate-y-1 transition-all cursor-pointer"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onCategorySelect(category.id)}
                >
                    <div className="p-3 bg-larache-blue-100 rounded-full mb-2">
                        <Icon name={category.icon} className="w-8 h-8 text-larache-blue-600" />
                    </div>
                    <p className="text-sm font-semibold text-center text-larache-blue-800">{category.name[language]}</p>
                </div>
            ))}
        </div>
    );
};

interface ListingCardProps {
    listing: Listing;
    onSelect: (listing: Listing) => void;
}

const ListingCard: React.FC<ListingCardProps> = ({ listing, onSelect }) => {
    const { language, T } = useAppContext();
    return (
        <div
            onClick={() => onSelect(listing)}
            className="bg-white rounded-lg shadow-md overflow-hidden transform hover:-translate-y-1 transition-transform duration-300 cursor-pointer group"
        >
            <img src={listing.image} alt={listing.name[language]} className="w-full h-48 object-cover" />
            <div className="p-4">
                <div className="flex justify-between items-start">
                    <h3 className="text-lg font-bold text-larache-blue-900 mb-1">{listing.name[language]}</h3>
                    {listing.verified && <Icon name="ShieldCheck" className="w-6 h-6 text-green-500 flex-shrink-0" title={T('verified')} />}
                </div>
                <div className="flex items-center text-sm text-gray-600 mb-2">
                    <Icon name="MapPin" className="w-4 h-4 mr-1 text-larache-ochre-700" />
                    <span>{listing.address}</span>
                </div>
                <div className="flex items-center text-sm mb-2">
                    <Icon name="Star" className="w-4 h-4 mr-1 text-yellow-400" />
                    <span className="font-bold text-gray-800">{listing.rating.toFixed(1)}</span>
                    <span className="text-gray-500 ml-1">({listing.reviewCount} {T('reviews')})</span>
                </div>
                {listing.distance !== undefined && (
                    <div className="flex items-center text-sm text-larache-blue-700 font-semibold mb-4">
                        <Icon name="Navigation" className="w-4 h-4 mr-1" />
                        <span>{listing.distance.toFixed(1)} {T('kmAway')}</span>
                    </div>
                )}
                <div className="flex flex-wrap gap-2">
                    {listing.tags[language].map(tag => (
                        <span key={tag} className="text-xs bg-larache-blue-50 text-larache-blue-700 px-2 py-1 rounded-full">{tag}</span>
                    ))}
                </div>
            </div>
        </div>
    );
};

interface ListingDetailModalProps {
    listing: Listing;
    onClose: () => void;
}

const ListingDetailModal: React.FC<ListingDetailModalProps> = ({ listing, onClose }) => {
    const { language, T } = useAppContext();

    useEffect(() => {
        const handleEsc = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleEsc);
        document.body.style.overflow = 'hidden';

        return () => {
            window.removeEventListener('keydown', handleEsc);
            document.body.style.overflow = 'auto';
        };
    }, [onClose]);

    const categoryName = CATEGORIES.find(c => c.id === listing.category)?.name[language] || '';
    const directionsLink = listing.mapLink || `https://www.google.com/maps/search/?api=1&query=${listing.lat},${listing.lng}`;

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 z-50 flex justify-center items-center p-4 animate-fade-in" onClick={onClose}>
            <div
                className="bg-white rounded-lg shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto relative animate-slide-up"
                onClick={(e) => e.stopPropagation()}
            >
                <button onClick={onClose} className="absolute top-3 right-3 text-gray-400 hover:text-gray-600 z-10">
                    <Icon name="X" className="w-8 h-8" />
                </button>
                <img src={listing.image} alt={listing.name[language]} className="w-full h-64 object-cover rounded-t-lg" />
                <div className="p-6">
                    <div className="flex justify-between items-start mb-2">
                        <h2 className="text-3xl font-bold text-larache-blue-900">{listing.name[language]}</h2>
                        <div className="flex items-center gap-2">
                            {listing.verified && (
                                <div className="flex items-center gap-1 text-green-600 bg-green-100 px-3 py-1 rounded-full text-sm font-semibold">
                                    <Icon name="ShieldCheck" className="w-5 h-5" />
                                    <span>{T('verified')}</span>
                                </div>
                            )}
                        </div>
                    </div>
                    <p className="text-md text-larache-ochre-700 font-semibold mb-4">{categoryName}</p>

                    <div className="flex items-center text-lg mb-4">
                        <Icon name="Star" className="w-5 h-5 mr-2 text-yellow-400" />
                        <span className="font-bold text-gray-800">{listing.rating.toFixed(1)}</span>
                        <span className="text-gray-500 ml-2">({listing.reviewCount} {T('reviews')})</span>
                    </div>

                    <div className="border-t border-gray-200 my-4"></div>

                    <div className="space-y-4 text-gray-700">
                        <div className="flex items-center">
                            <Icon name="MapPin" className="w-6 h-6 mr-3 text-larache-blue-600" />
                            <span>{listing.address}</span>
                        </div>
                        <div className="flex items-center">
                            <Icon name="Clock" className="w-6 h-6 mr-3 text-larache-blue-600" />
                            <span><span className="font-semibold">{T('openingHours')}:</span> {listing.hours}</span>
                        </div>
                        {listing.phone !== 'N/A' && (
                            <div className="flex items-center">
                                <Icon name="Phone" className="w-6 h-6 mr-3 text-larache-blue-600" />
                                <a href={`tel:${listing.phone}`} className="hover:underline">{listing.phone}</a>
                            </div>
                        )}
                        {listing.website && (
                            <div className="flex items-center">
                                <Icon name="Globe" className="w-6 h-6 mr-3 text-larache-blue-600" />
                                <a href={listing.website} target="_blank" rel="noopener noreferrer" className="text-larache-blue-700 hover:underline break-all">{listing.website}</a>
                            </div>
                        )}
                    </div>

                    <div className="border-t border-gray-200 my-6"></div>

                    <div className="flex flex-col sm:flex-row gap-4">
                        <a href={directionsLink} target="_blank" rel="noopener noreferrer" className="flex-1 text-center bg-larache-blue-600 text-white font-bold py-3 px-6 rounded-lg hover:bg-larache-blue-700 transition-colors flex items-center justify-center gap-2">
                            <Icon name="Navigation" className="w-5 h-5" />
                            {T('directions')}
                        </a>
                        {listing.phone !== 'N/A' && (
                            <a href={`tel:${listing.phone}`} className="flex-1 text-center bg-larache-ochre-500 text-larache-ochre-950 font-bold py-3 px-6 rounded-lg hover:bg-larache-ochre-600 transition-colors flex items-center justify-center gap-2">
                                <Icon name="Phone" className="w-5 h-5" />
                                {T('call')}
                            </a>
                        )}
                    </div>

                </div>
            </div>
            <style>{`
                @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
                .animate-fade-in { animation: fade-in 0.3s ease-out forwards; }
                @keyframes fade-in-fast { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
                .animate-fade-in-fast { animation: fade-in-fast 0.1s ease-out forwards; transform-origin: top right; }
                @keyframes slide-up { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
                .animate-slide-up { animation: slide-up 0.3s ease-out forwards; }
            `}</style>
        </div>
    );
};
interface MobileNavBarProps {
    onAddBusinessClick: () => void;
    onHomeClick: () => void;
    onNearestClick: () => void;
}
const MobileNavBar: React.FC<MobileNavBarProps> = ({ onAddBusinessClick, onHomeClick, onNearestClick }) => {
    const { T } = useAppContext();
    interface NavItem { label: string; icon: IconName; action: () => void; }
    const navItems: NavItem[] = [
        { label: T('home'), icon: 'Home', action: onHomeClick },
        { label: T('nearMe'), icon: 'MapPin', action: onNearestClick },
        { label: T('addListing'), icon: 'PlusCircle', action: onAddBusinessClick },
        { label: T('categories'), icon: 'ChevronDown', action: () => { } },
    ];
    return (
        <div className="fixed bottom-0 left-0 right-0 bg-white shadow-[0_-2px_10px_rgba(0,0,0,0.1)] md:hidden z-50">
            <div className="flex justify-around items-center h-16">
                {navItems.map(item => (
                    <button key={item.label} onClick={item.action} className="flex flex-col items-center justify-center text-gray-600 hover:text-larache-blue-600 w-full pt-2">
                        <Icon name={item.icon} className="w-6 h-6 mb-1" />
                        <span className="text-xs">{item.label}</span>
                    </button>
                ))}
            </div>
        </div>
    );
};
interface BusinessSubmissionModalProps {
    onClose: () => void;
    onSubmit: (data: any) => Promise<boolean>;
}

const BusinessSubmissionModal: React.FC<BusinessSubmissionModalProps> = ({ onClose, onSubmit }) => {
    const { T, language, direction } = useAppContext();
    const [formData, setFormData] = useState({
        name: '', category: '', description: '', phone: '', email: '', address: '', website: '', mapLink: '', plan: 'monthly' as 'monthly' | 'yearly', imageFile: null,
    });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    useEffect(() => {
        const handleEsc = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
        window.addEventListener('keydown', handleEsc);
        document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', handleEsc);
            document.body.style.overflow = 'auto';
        };
    }, [onClose]);

    const validate = () => {
        const newErrors: Record<string, string> = {};
        if (!formData.name.trim()) newErrors.name = T('validationRequired');
        if (!formData.category) newErrors.category = T('validationRequired');
        if (!formData.phone.trim()) {
        }
        // newErrors.contact = T('validationContact');      // if (!formData.phone.trim() && !formData.email.trim()) {

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    // const handleSubmit = async (e: React.FormEvent) => {
    //     e.preventDefault();
    //     setSubmitError(null);
    //     if (validate()) {
    //         setIsSubmitting(true);
    //         const submissionData = {
    //             ...formData,
    //             contact: formData.phone,

    //         }; //   contact: formData.phone || formData.email,
    //         const success = await onSubmit(submissionData);
    //         setIsSubmitting(false);

    //         if (success) {
    //             setIsSubmitted(true);
    //         } else {
    //             setSubmitError(T('submissionError'));
    //         }
    //     }
    // };
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitError(null);

        if (validate()) {
            setIsSubmitting(true);

            try {
                let imageUrl = '';

                // ✅ إذا اختار المستخدم صورة
                if (formData.imageFile) {
                    const file = formData.imageFile;
                    const fileName = `${Date.now()}-${file.name}`;

                    // رفع الصورة إلى bucket "business-logos"
                    const { data: uploadData, error: uploadError } = await supabase.storage
                        .from('business-logos')
                        .upload(fileName, file);

                    if (uploadError) throw uploadError;

                    // الحصول على الرابط العام للصورة
                    const { data: publicUrlData } = supabase.storage
                        .from('business-logos')
                        .getPublicUrl(uploadData.path);

                    imageUrl = publicUrlData.publicUrl;
                }

                // 👇 الآن نحفظ البيانات في قاعدة البيانات
                // const submissionData = {
                //     ...formData,
                //     contact: formData.phone,
                //     image: imageUrl, 
                // };// ✅ نحفظ رابط الصورة هنا
                const { imageFile, ...rest } = formData;
                const submissionData = {
                    ...rest,
                    contact: formData.phone,
                    image: imageUrl, // ✅ فقط رابط الصورة
                };


                const success = await onSubmit(submissionData);

                if (success) {
                    setIsSubmitted(true);
                } else {
                    setSubmitError(T('submissionError'));
                }
            } catch (error) {
                console.error('Error uploading or inserting:', error);
                setSubmitError('Error uploading image or saving data');
            } finally {
                setIsSubmitting(false);
            }
        }
    };


    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-60 z-50 flex justify-center items-center p-4 animate-fade-in" onClick={onClose}>
            <div className="bg-white rounded-lg shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto relative animate-slide-up" onClick={(e) => e.stopPropagation()}>
                <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 z-10">
                    <Icon name="X" className="w-7 h-7" />
                </button>

                {isSubmitted ? (
                    <div className="p-8 text-center">
                        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Icon name="ShieldCheck" className="w-10 h-10 text-green-600" />
                        </div>
                        <h2 className="text-2xl font-bold text-larache-blue-900 mb-2">{T('submissionSuccessTitle')}</h2>
                        <p className="text-gray-600 mb-6">{T('submissionSuccessMessage')}</p>
                        <button onClick={onClose} className="bg-larache-blue-600 text-white font-bold py-2 px-6 rounded-lg hover:bg-larache-blue-700 transition-colors">
                            {T('close')}
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="p-8 space-y-6">
                        <h2 className="text-2xl font-bold text-larache-blue-900 text-center">{T('submissionTitle')}</h2>

                        <div>
                            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">{T('businessName')}</label>
                            <input type="text" name="name" id="name" value={formData.name} onChange={handleChange} className={`w-full p-2 border rounded-md ${errors.name ? 'border-red-500' : 'border-gray-300'}`} />
                            {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
                        </div>

                        <div>
                            <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-1">{T('businessCategory')}</label>
                            <select name="category" id="category" value={formData.category} onChange={handleChange} className={`w-full p-2 border rounded-md ${errors.category ? 'border-red-500' : 'border-gray-300'}`}>
                                <option value="">{T('selectCategory')}</option>
                                {CATEGORIES.map(cat => <option key={cat.id} value={cat.id}>{cat.name[language]}</option>)}
                            </select>
                            {errors.category && <p className="text-red-500 text-xs mt-1">{errors.category}</p>}
                        </div>

                        <div>
                            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">{T('description')}</label>

                            <textarea name="description" id="description" value={formData.description || ''} onChange={handleChange} rows={3} className="w-full p-2 border border-gray-300 rounded-md"></textarea>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{T('contactInfo')}</label>
                            <input type="tel" name="phone" placeholder={T('phoneOrWhatsapp')} value={formData.phone} onChange={handleChange} className="w-full p-2 border border-gray-300 rounded-md mb-2" />
                            <input type="email" name="email" placeholder={T('email')} value={formData.email} onChange={handleChange} className="w-full p-2 border border-gray-300 rounded-md" />

                        </div>

                        <div>
                            <label htmlFor="address" className="block text-sm font-medium text-gray-700 mb-1">{T('address')}</label>
                            <input type="text" name="address" id="address" value={formData.address || ''} onChange={handleChange} className="w-full p-2 border border-gray-300 rounded-md" />
                        </div>

                        <div>
                            <label htmlFor="mapLink" className="block text-sm font-medium text-gray-700 mb-1">{T('mapLink')}</label>
                            <input type="url" name="mapLink" id="mapLink" placeholder="https://maps.app.goo.gl/..." value={formData.mapLink || ''} onChange={handleChange} className="w-full p-2 border border-gray-300 rounded-md" />
                        </div>

                        <div>
                            <label htmlFor="website" className="block text-sm font-medium text-gray-700 mb-1">{T('website')}</label>
                            <input type="url" name="website" id="website" placeholder="https://example.com" value={formData.website || ''} onChange={handleChange} className="w-full p-2 border border-gray-300 rounded-md" />
                        </div>
                        <div className="form-group">
                            <label htmlFor="logo" className="block text-sm font-medium text-gray-700 mb-1">
                                {/* { {T('Image Of business')} } */}
                                Image Of business
                            </label>
                            <input
                                id="logo"
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                    const image = e.target.files?.[0] || null;
                                    setFormData({ ...formData, imageFile: image }); // ✅ استخدم imageFile بدل file
                                    if (image) {
                                        const previewUrl = URL.createObjectURL(image);
                                        setImagePreview(previewUrl); // ✅ الآن المعاينة تعمل
                                    }
                                }}
                                className="w-full border border-gray-300 rounded-md p-2"
                            />
                        </div>

                        {/* ✅ معاينة الصورة قبل الإرسال */}
                        {imagePreview && (
                            <div className="mt-3 text-center">
                                <p className="text-sm text-gray-600 mb-2">{T('imagePreview')}</p>
                                <img
                                    src={imagePreview}
                                    alt="Preview"
                                    className="mx-auto w-32 h-32 object-cover rounded-lg border border-gray-200 shadow-sm"
                                />
                            </div>
                        )}


                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">{T('pricingPlan')}</label>
                            <div className="flex flex-col sm:flex-row gap-4">
                                <label className={`flex items-center p-3 border rounded-md flex-1 cursor-pointer transition-all ${formData.plan === 'monthly' ? 'border-larache-blue-500 bg-larache-blue-50 ring-2 ring-larache-blue-300' : 'border-gray-300 hover:border-larache-blue-400'}`}>
                                    <input type="radio" name="plan" value="monthly" checked={formData.plan === 'monthly'} onChange={handleChange} className={`h-4 w-4 text-larache-blue-600 focus:ring-larache-blue-500 ${direction === 'rtl' ? 'ml-3' : 'mr-3'}`} />
                                    <div>
                                        <span className="font-semibold text-gray-800">{T('monthlyPlanName')}</span>
                                        <span className="block text-sm text-gray-500">{T('monthlyPlanPrice')}</span>
                                    </div>
                                </label>
                                <label className={`flex items-center p-3 border rounded-md flex-1 cursor-pointer transition-all ${formData.plan === 'yearly' ? 'border-larache-blue-500 bg-larache-blue-50 ring-2 ring-larache-blue-300' : 'border-gray-300 hover:border-larache-blue-400'}`}>
                                    <input type="radio" name="plan" value="yearly" checked={formData.plan === 'yearly'} onChange={handleChange} className={`h-4 w-4 text-larache-blue-600 focus:ring-larache-blue-500 ${direction === 'rtl' ? 'ml-3' : 'mr-3'}`} />
                                    <div>
                                        <span className="font-semibold text-gray-800">{T('yearlyPlanName')}</span>
                                        <span className="block text-sm text-gray-500">{T('yearlyPlanPrice')}</span>
                                    </div>
                                </label>
                            </div>
                        </div>

                        {submitError && (
                            <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4" role="alert">
                                <p>{submitError}</p>
                            </div>
                        )}
                        <button type="submit" disabled={isSubmitting} className="w-full bg-larache-blue-600 text-white font-bold py-3 px-6 rounded-lg hover:bg-larache-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex justify-center items-center">
                            {isSubmitting ? (
                                <>
                                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    {T('processing')}
                                </>
                            ) : T('submitButton')}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};

// --- MAIN APP COMPONENT ---
const App: React.FC = () => {
    const [language, setLanguage] = useState<Language>('en');
    const [direction, setDirection] = useState<Direction>('ltr');
    const [searchResults, setSearchResults] = useState<Listing[] | null>(null);
    const [currentView, setCurrentView] = useState<View>('home');
    const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
    const [isSubmissionModalOpen, setIsSubmissionModalOpen] = useState(false);
    const [locationError, setLocationError] = useState<string | null>(null);

    useEffect(() => {
        const browserLang = navigator.language.split('-')[0] as Language;
        if (browserLang === 'ar') {
            setLanguage('ar');
        } else if (browserLang === 'fr') {
            setLanguage('fr');
        } else {
            setLanguage('en');
        }
    }, []);

    useEffect(() => {
        const newDirection = language === 'ar' ? 'rtl' : 'ltr';
        setDirection(newDirection);
        document.documentElement.lang = language;
        document.documentElement.dir = newDirection;
    }, [language]);

    // const T = useCallback((key: keyof typeof UI_TEXT): string => {
    //     return UI_TEXT[key][language];
    // }, [language]);

    const T = useCallback((key: keyof typeof UI_TEXT): string => {
        return UI_TEXT[key]?.[language] || key;
    }, [language]);


    // const handleSubmission = async (data: any): Promise<boolean> => {
    //     console.log("Submitting new business to backend:", data);
    //     try {
    //         // By using a relative URL, we assume the frontend is served from the same
    //         // domain as the backend API. This is standard for production and avoids
    //         // CORS (Cross-Origin Resource Sharing) errors.
    //         // In a local development environment where the frontend and backend run on
    //         // different ports (e.g., frontend on localhost:3000, backend on localhost:80),
    //         // you may need to configure a proxy in your frontend development server.
    //         const response = await fetch('/larache_prj/api/submit_business.php', {
    //             method: 'POST',
    //             headers: {
    //                 'Content-Type': 'application/json',
    //             },
    //             body: JSON.stringify(data),
    //         });

    //         if (!response.ok) {
    //             // Try to get a meaningful error message from the backend
    //             const errorData = await response.json().catch(() => ({ message: 'An unknown server error occurred.' }));
    //             throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
    //         }

    //         const result = await response.json();
    //         console.log('Submission successful:', result);
    //         return true;

    //     } catch (error) {
    //         console.error("Error submitting business:", error);
    //         return false;
    //     }
    // };




    const handleSubmission = async (data: any): Promise<boolean> => {
        try {
            const { error } = await supabase
                .from('businesses') // ← اسم الجدول الذي أنشأته في Supabase
                .insert([data])

            if (error) {
                console.error('Error inserting data:', error.message)
                return false
            }

            console.log('Data inserted successfully!')
            return true
        } catch (err) {
            console.error('Unexpected error:', err)
            return false
        }
    }

    const handleSelectListing = (listing: Listing) => {
        setSelectedListing(listing);
    };

    const handleCloseDetail = () => {
        setSelectedListing(null);
    };

    const handleSearch = useCallback((filters: ParsedSearchQuery) => {
        setLocationError(null);
        setCurrentView('searchResults');
        console.log("Filtering with:", filters);
        let results = [...MOCK_LISTINGS].map(l => ({ ...l, distance: undefined }));

        if (filters.category) {
            const catId = CATEGORIES.find(c =>
                c.name.en.toLowerCase().includes(filters.category!.toLowerCase()) ||
                c.name.fr.toLowerCase().includes(filters.category!.toLowerCase()) ||
                c.name.ar.includes(filters.category!)
            )?.id;
            if (catId) {
                results = results.filter(l => l.category === catId);
            }
        }

        if (filters.keywords.length > 0) {
            results = results.filter(listing =>
                filters.keywords.some(keyword =>
                    listing.name[language].toLowerCase().includes(keyword.toLowerCase()) ||
                    listing.tags[language].some(tag => tag.toLowerCase().includes(keyword.toLowerCase()))
                )
            );
        }

        setSearchResults(results);
    }, [language]);

    const handleCategorySelect = (categoryId: string) => {
        setLocationError(null);
        setCurrentView('searchResults');
        const results = MOCK_LISTINGS.filter(listing => listing.category === categoryId).map(l => ({ ...l, distance: undefined }));
        setSearchResults(results);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleNearestSearch = useCallback(() => {
        setCurrentView('searchResults');
        setLocationError(null);

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                // If there are already search results, filter those. Otherwise, use all listings.
                const listToSearch = (searchResults && searchResults.length > 0) ? searchResults : MOCK_LISTINGS;

                const sorted = [...listToSearch]
                    .map(listing => ({
                        ...listing,
                        distance: getDistance(latitude, longitude, listing.lat, listing.lng),
                    }))
                    .sort((a, b) => a.distance - b.distance);

                setSearchResults(sorted);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            },
            (error) => {
                console.error("Geolocation error:", error);
                setLocationError(T('locationError'));
                setSearchResults([]); // Show no results message
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        );
    }, [T, searchResults]);

    const handleGoHome = () => {
        setCurrentView('home');
        setSearchResults(null);
        setLocationError(null);
        window.scrollTo(0, 0);
    };


    const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
        const contextValue = { language, direction, setLanguage, T };
        return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
    };

    const renderContent = () => {
        switch (currentView) {
            case 'searchResults':
                return (
                    <div className="my-8">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-2xl font-bold text-larache-blue-900">{T('searchResults')}</h2>
                            <button onClick={handleGoHome} className="text-larache-blue-600 hover:text-larache-blue-800 flex items-center gap-1 font-semibold">
                                <Icon name="X" className="w-5 h-5" /> {T('backToHome')}
                            </button>
                        </div>
                        {locationError ? (
                            <p className="text-center text-red-600 bg-red-100 p-4 rounded-lg">{locationError}</p>
                        ) : searchResults && searchResults.length > 0 ? (
                            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {searchResults.map(listing => <ListingCard key={listing.id} listing={listing} onSelect={handleSelectListing} />)}
                            </div>
                        ) : searchResults === null ? (
                            <p className="text-center text-gray-500 py-12">Loading...</p>
                        ) : (
                            <p className="text-center text-gray-500 py-12">{T('noResults')}</p>
                        )}
                    </div>
                );

            case 'allCategories':
                return (
                    <div className="my-8">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-2xl font-bold text-larache-blue-900">{T('allCategories')}</h2>
                            <button onClick={handleGoHome} className="text-larache-blue-600 hover:text-larache-blue-800 flex items-center gap-1 font-semibold">
                                <Icon name="Home" className="w-5 h-5" /> {T('backToHome')}
                            </button>
                        </div>
                        <CategoryGrid onCategorySelect={handleCategorySelect} />
                    </div>
                );

            case 'home':
            default:
                return (
                    <>
                        <section className="my-12">
                            <h2 className="text-2xl font-bold text-larache-blue-900 mb-4">{T('categories')}</h2>
                            <CategoryGrid onCategorySelect={handleCategorySelect} limit={8} />
                            <div className="text-center mt-8">
                                <button
                                    onClick={() => setCurrentView('allCategories')}
                                    className="px-6 py-3 bg-larache-blue-100 text-larache-blue-700 font-bold rounded-full hover:bg-larache-blue-200 transition-colors"
                                >
                                    {T('seeMore')}
                                </button>
                            </div>
                        </section>
                        <section className="my-12">
                            <h2 className="text-2xl font-bold text-larache-blue-900 mb-4">{T('featuredListings')}</h2>
                            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {MOCK_LISTINGS.slice(0, 6).map(listing => (
                                    <ListingCard key={listing.id} listing={listing} onSelect={handleSelectListing} />
                                ))}
                            </div>
                        </section>
                    </>
                );
        }
    }

    return (
        <AppProvider>
            <div className={`min-h-screen bg-gray-50 ${language === 'ar' ? 'font-cairo' : 'font-poppins'}`}>
                <Header
                    onAddBusinessClick={() => setIsSubmissionModalOpen(true)}
                />
                <main className="container mx-auto px-4 pb-24 md:pb-8">
                    <div className="my-8">
                        <SearchBar onSearch={handleSearch} onNearest={handleNearestSearch} />
                    </div>
                    {renderContent()}
                </main>
                <footer className="text-center py-4 text-gray-500 text-sm">
                    <p>&copy; 2024 Larache Guide. All rights reserved.</p>
                </footer>
                <MobileNavBar onAddBusinessClick={() => setIsSubmissionModalOpen(true)} onHomeClick={handleGoHome} onNearestClick={handleNearestSearch} />
                {selectedListing && <ListingDetailModal listing={selectedListing} onClose={handleCloseDetail} />}
                {isSubmissionModalOpen && <BusinessSubmissionModal onClose={() => setIsSubmissionModalOpen(false)} onSubmit={handleSubmission} />}
            </div>
        </AppProvider>
    );
};

export default App;
