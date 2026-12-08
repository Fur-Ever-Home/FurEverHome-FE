export interface FavoriteAnimal {
  id: number | string;
  id_animal?: number | string;
  name: string;
  nume?: string;
  species?: string;
  breed?: string;
  gender?: string;
  sex?: string;
  age?: string | number;
  size?: string;
  shelter?: string;
  location?: string;
  locationType?: string;
  status?: string;
  temperament?: string;
  color?: string;
  description?: string;
  descriptionRo?: string;
  descriptionEn?: string;
  imageUrl?: string;
  image?: string;
  images?: string[];
  vaccinated?: boolean;
  dewormed?: boolean;
  sterilized?: boolean;
  microchipped?: boolean;
  petFriendly?: boolean;
  childFriendly?: boolean;
  noAllergies?: boolean;
  isDistanceAdoption?: boolean;
  adoptionType?: string;
  needType?: string;
  fundingPercent?: number;
}

export interface FavoritesContextValue {
  favoriteIds: string[];
  favoriteAnimals: FavoriteAnimal[];
  favoritesCount: number;
  isLoadingFavorites: boolean;
  isFavorite: (animalId?: string | number | null) => boolean;
  isToggling: (animalId?: string | number | null) => boolean;
  toggleFavorite: (animal: FavoriteAnimal) => Promise<boolean>;
  removeFavorite: (animalId: string | number) => Promise<boolean>;
  refreshFavorites: () => Promise<void>;
}
