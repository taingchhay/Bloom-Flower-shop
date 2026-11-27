export default function EmptyState({ icon: Icon, title, message, action, className = '' }) {
  return (
    <div className={`flex flex-col items-center px-6 py-12 text-center ${className}`}>
      {Icon && (
        <div className="mb-4 rounded-full bg-blush-50 p-4">
          <Icon className="h-8 w-8 text-blush-600" aria-hidden="true" />
        </div>
      )}
      <h2 className="text-lg font-semibold">{title}</h2>
      {message && <p className="mt-2 max-w-md text-gray-600">{message}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
