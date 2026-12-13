export type Product = {
  id: number;
  title: string;
  category: string;
  price: number;
  city: string;
  condition: string;
  image: string;
  featured?: boolean;
};

export const categories = [
  { name: 'الكل', icon: '▦' },
  { name: 'هواتف وإلكترونيات', icon: '▣' },
  { name: 'ملابس رجالية', icon: '◇' },
  { name: 'ملابس نسائية', icon: '♧' },
  { name: 'سيارات وقطع غيار', icon: '▱' },
  { name: 'عقارات', icon: '⌂' },
  { name: 'أثاث ومنازل', icon: '▤' },
  { name: 'خدمات', icon: '✳' }
];

export const products: Product[] = [
  { id: 1, title: 'هاتف Samsung Galaxy A54', category: 'هواتف وإلكترونيات', price: 8200, city: 'نواكشوط', condition: 'مستعمل - ممتاز', image: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=900&q=85', featured: true },
  { id: 2, title: 'ساعة يد كلاسيكية أنيقة', category: 'ملابس رجالية', price: 1250, city: 'نواذيبو', condition: 'جديد', image: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=900&q=85' },
  { id: 3, title: 'حقيبة نسائية بتصميم عصري', category: 'ملابس نسائية', price: 1900, city: 'نواكشوط', condition: 'جديد', image: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=900&q=85', featured: true },
  { id: 4, title: 'أريكة مريحة لغرفة المعيشة', category: 'أثاث ومنازل', price: 14500, city: 'نواكشوط', condition: 'مستعمل - جيد', image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=900&q=85' },
  { id: 5, title: 'سيارة عائلية بحالة جيدة', category: 'سيارات وقطع غيار', price: 285000, city: 'أطار', condition: 'مستعمل', image: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=900&q=85' },
  { id: 6, title: 'شقة عصرية للإيجار', category: 'عقارات', price: 18000, city: 'نواكشوط', condition: 'متاح الآن', image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=900&q=85' },
  { id: 7, title: 'سماعات لاسلكية عالية الجودة', category: 'هواتف وإلكترونيات', price: 2100, city: 'كيهيدي', condition: 'جديد', image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900&q=85' },
  { id: 8, title: 'خدمات تصوير مناسبات', category: 'خدمات', price: 3500, city: 'نواكشوط', condition: 'حجز متاح', image: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=900&q=85' }
];