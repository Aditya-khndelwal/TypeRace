import { useCallback, useState } from 'react';

export const CARS = [
  { id: 'apex', code: '01', name: 'APEX GT', accent: '#FACC15' },
  { id: 'vector', code: '02', name: 'VECTOR R', accent: '#F8FAFC' },
  { id: 'rally', code: '03', name: 'RALLY X', accent: '#EAB308' },
];

const STORAGE_KEY = 'typerace_selected_car';

export function useCarSelection() {
  const [selectedCar, setSelectedCarState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && CARS.some((c) => c.id === saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'apex';
  });

  const setSelectedCar = useCallback((id) => {
    setSelectedCarState(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // ignore storage errors
    }
  }, []);

  return { selectedCar, setSelectedCar, cars: CARS };
}
