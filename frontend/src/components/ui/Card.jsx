export default function Card({ as: Tag = 'div', className = '', padded = true, children, ...props }) {
  return (
    <Tag className={`rounded-card border border-gray-200 bg-white shadow-soft ${padded ? 'p-5 sm:p-6' : ''} ${className}`} {...props}>
      {children}
    </Tag>
  );
}
