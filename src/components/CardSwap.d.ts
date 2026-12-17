import type { ForwardRefExoticComponent, HTMLAttributes, ReactNode, RefAttributes } from 'react';

export interface CardSwapItem {
  title?: string;
  image?: string;
  alt?: string;
  icon?: ReactNode;
}

export interface CardSwapHandle {
  next: () => void;
  prev: () => void;
}

export interface CardSwapProps {
  items?: CardSwapItem[];
  children?: ReactNode;
  width?: number;
  height?: number;
  cardDistance?: number;
  verticalDistance?: number;
  depth?: number;
  skewAmount?: number;
  visibleCards?: number;
  delay?: number;
  autoplay?: boolean;
  pauseOnHover?: boolean;
  draggable?: boolean;
  speed?: number;
  bounce?: number;
  parallax?: number;
  hoverSpread?: number;
  dim?: number;
  cardRadius?: number;
  intro?: boolean;
  /** 'tech' is the LIWAD showcase look (dark navy tile, accent-coloured rim) */
  theme?: 'dark' | 'light' | 'tech';
  onCardClick?: (index: number) => void;
  onChange?: (index: number) => void;
  className?: string;
}

export declare const Card: ForwardRefExoticComponent<HTMLAttributes<HTMLDivElement> & { customClass?: string } & RefAttributes<HTMLDivElement>>;

declare const CardSwap: ForwardRefExoticComponent<CardSwapProps & RefAttributes<CardSwapHandle>>;
export default CardSwap;
