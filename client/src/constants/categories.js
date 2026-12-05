import { Trash2, Zap, Construction, Recycle, Car, CircleDot } from 'lucide-react';

export const CATEGORIES = [
  { value: 'overflowing_bin', label: 'Garbage / bin', icon: Trash2 },
  { value: 'litter_plastic', label: 'Plastic litter', icon: Recycle },
  { value: 'construction_debris', label: 'Debris / rubble', icon: Construction },
  { value: 'hazardous_e-waste', label: 'E-waste / hazard', icon: Zap },
  { value: 'pothole', label: 'Pothole', icon: CircleDot },
  { value: 'illegal_parking', label: 'Blocked road', icon: Car },
];
