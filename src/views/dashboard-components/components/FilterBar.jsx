import { useState } from 'react';
import './FilterBar.css';

export default function FilterBar({ collapsed, onFilterApply }) {
  const currentYear = new Date().getFullYear();
  const defaultStartDate = `${currentYear}-01-01`;
  const defaultEndDate = `${currentYear}-12-31`;

  const filters = [
    { id: 'type', label: 'Type', options: ['All', 'Agency', 'Trading', 'Store'] },
  ];

  const [selected, setSelected] = useState({
    type: 'All',
    startDate: defaultStartDate,
    endDate: defaultEndDate
  });

  const handleChange = (id, value) => {
    setSelected(prev => ({ ...prev, [id]: value }));
  };

  const handleApply = () => {
    if (onFilterApply) onFilterApply(selected);
  };

  const handleClear = () => {
    const reset = { type: 'All', startDate: defaultStartDate, endDate: defaultEndDate };
    setSelected(reset);
    if (onFilterApply) onFilterApply(reset);
  };

  return (
    <div className={`filter-bar${collapsed ? ' sidebar-collapsed' : ''}`}>
      {filters.map(f => (
        <div className="filter-item" key={f.id}>
          <label className="filter-label">{f.label}</label>
          <select
            className="filter-select"
            id={`filter-${f.id}`}
            value={selected[f.id]}
            onChange={e => handleChange(f.id, e.target.value)}
          >
            {f.options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
      ))}

      <div className="filter-item">
        <label className="filter-label">Start Date</label>
        <input
          type="date"
          className="filter-input"
          value={selected.startDate}
          onChange={e => handleChange('startDate', e.target.value)}
        />
      </div>

      <div className="filter-item">
        <label className="filter-label">End Date</label>
        <input
          type="date"
          className="filter-input"
          value={selected.endDate}
          onChange={e => handleChange('endDate', e.target.value)}
        />
      </div>

      <div className="filter-actions">
        <button className="filter-btn filter-btn-apply" onClick={handleApply}>Apply</button>
        <button className="filter-btn filter-btn-clear" onClick={handleClear}>Clear</button>
      </div>
    </div>
  );
}
