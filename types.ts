// Fix: Moved IconName from components/Icons.tsx to make it a central type definition.
export type IconName = 
  | 'MapPin' | 'PlusCircle' | 'Globe' | 'ChevronDown' | 'Search' 
  | 'ShieldCheck' | 'Star' | 'X' | 'Clock' | 'Phone' | 'Navigation' 
  | 'Home' | 'Map'
  // Category Icons
  | 'Restaurant' | 'Cafe' | 'Hotel' | 'ShoppingBag' | 'Sun' 
  | 'Landmark' | 'Pill' | 'Bank' | 'Scissors' | 'Hammer' | 'Layers'
  | 'Car' | 'Cookie' | 'ConciergeBell' | 'PartyPopper' | 'Wrench' | 'Gamepad2'
  | 'Shield' | 'Football' | 'Briefcase' | 'Stadium' | 'Gym';

export type Language = 'en' | 'fr' | 'ar';
export type Direction = 'ltr' | 'rtl';

export interface Category {
  id: string;
  name: { [key in Language]: string };
  // Fix: Changed type from 'string' to 'IconName' for better type safety.
  icon: IconName; // Icon component name
}

export interface Listing {
  id: number;
  name: { [key in Language]: string };
  category: string;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  hours: string;
  verified: boolean;
  rating: number;
  reviewCount: number;
  image: string;
  tags: { [key in Language]: string[] };
  website?: string;
  mapLink?: string;
  distance?: number;
}

export interface Translations {
  [key: string]: { [key in Language]: string };
}

export interface ParsedSearchQuery {
  category: string | null;
  status: string | null;
  location: string | null;
  keywords: string[];
}