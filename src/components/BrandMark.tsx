import { BRAND_MARK_SHAPES, BRAND_MARK_VIEWBOX } from '../brand-mark';

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox={BRAND_MARK_VIEWBOX}
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {BRAND_MARK_SHAPES.map((shape, index) =>
        shape.type === 'rect' ? (
          <rect
            key={index}
            x={shape.x}
            y={shape.y}
            width={shape.width}
            height={shape.height}
            rx={shape.rx}
            fill={shape.fill}
            fillOpacity={shape.fillOpacity}
          />
        ) : (
          <path key={index} d={shape.d} fill={shape.fill} fillOpacity={shape.fillOpacity} />
        ),
      )}
    </svg>
  );
}
