import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

interface MutationRecord {
  caseNumber: string;
  raiyat: string;
  details: string;
  anchal: string;
  date: string;
  status: 'Approved' | 'Under Review' | 'Disposed';
  actionLabel: string;
}

const MUTATION_DATA: MutationRecord[] = [
  {
    caseNumber: 'BR-2024-0921',
    raiyat: 'Rameshwar Prasad Sinha',
    details: 'Khata No. 142 • Plot 892',
    anchal: 'Danapur, Patna',
    date: '14 May 2024',
    status: 'Approved',
    actionLabel: 'View Panji-II',
  },
  {
    caseNumber: 'BR-2024-1104',
    raiyat: 'Pooja Kumari Devi',
    details: 'Khata No. 89 • Plot 312',
    anchal: 'Kanti, Muzaffarpur',
    date: '12 May 2024',
    status: 'Under Review',
    actionLabel: 'Track Status',
  },
  {
    caseNumber: 'BR-2024-0842',
    raiyat: 'Devendra Kumar Yadav',
    details: 'Khata No. 204 • Plot 1540',
    anchal: 'Patna Sadar, Patna',
    date: '08 May 2024',
    status: 'Approved',
    actionLabel: 'View Panji-II',
  },
  {
    caseNumber: 'BR-2024-0728',
    raiyat: 'Alokba Agro Products Ltd.',
    details: 'Khata No. 511 • Plot 418',
    anchal: 'Nathnagar, Bhagalpur',
    date: '03 May 2024',
    status: 'Disposed',
    actionLabel: 'Order Copy',
  },
  {
    caseNumber: 'BR-2024-0618',
    raiyat: 'Sneha Rai & Manoj Jha',
    details: 'Khata No. 76 • Plot 129',
    anchal: 'Danapur, Patna',
    date: '28 Apr 2024',
    status: 'Approved',
    actionLabel: 'View Panji-II',
  },
];

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, user } = useAuth();

  // Active navigation tab
  const [activeNav, setActiveNav] = useState<string>(() => {
    if (location.pathname.includes('settings')) return 'Profile';
    return 'Dashboard';
  });

  const [activeFilter, setActiveFilter] = useState<'All' | 'Danapur' | 'Patna Sadar' | 'Muzaffarpur'>('All');

  // Search Land Records States
  const [searchTab, setSearchTab] = useState<'plot' | 'jamabandi' | 'owner' | 'deed'>('plot');
  const [searchDistrict, setSearchDistrict] = useState('Patna (पटना)');
  const [searchAnchal, setSearchAnchal] = useState('Danapur Anchal');
  const [searchMauza, setSearchMauza] = useState('Danapur (Thana No. 23)');
  const [searchKhataKhesra, setSearchKhataKhesra] = useState('Khata 142, Khesra 892');
  const [searchResultsCount, setSearchResultsCount] = useState(2);

  // Profile & Settings Form States
  const [officerName, setOfficerName] = useState(user?.fullName || 'Rajesh Kumar Sharma');
  const [employeeId] = useState('OFF-MH-2023-94821');
  const [officeEmail, setOfficeEmail] = useState('rajesh.sharma@landrecords.gov.in');
  const [mobileNumber, setMobileNumber] = useState('+91 98201 44521');
  const [districtOffice, setDistrictOffice] = useState('Bihar District Central Registry');
  const [talukaOffice, setTalukaOffice] = useState('Haveli Sub-Registry Office 04');
  const [languagePreference, setLanguagePreference] = useState('English (EN)');

  // Preferences
  const [twoFactor, setTwoFactor] = useState(true);
  const [autoLogout, setAutoLogout] = useState('30 minutes');
  const [darkMode, setDarkMode] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Hide the global MainLayout navbar/footer to render exact standalone dashboard
  useEffect(() => {
    const nav = document.querySelector('.navbar') as HTMLElement;
    const footer = document.querySelector('.footer') as HTMLElement;
    const main = document.querySelector('.main-content') as HTMLElement;

    if (nav) nav.style.display = 'none';
    if (footer) footer.style.display = 'none';
    if (main) {
      main.style.padding = '0';
      main.style.maxWidth = '100%';
      main.style.margin = '0';
    }

    return () => {
      if (nav) nav.style.display = '';
      if (footer) footer.style.display = '';
      if (main) {
        main.style.padding = '';
        main.style.maxWidth = '';
        main.style.margin = '';
      }
    };
  }, []);

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  const handleClearSearchFilters = () => {
    setSearchKhataKhesra('');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchResultsCount(2);
  };

  const handleSaveSettings = () => {
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleCancelSettings = () => {
    setOfficerName('Rajesh Kumar Sharma');
    setOfficeEmail('rajesh.sharma@landrecords.gov.in');
    setMobileNumber('+91 98201 44521');
    setDistrictOffice('Bihar District Central Registry');
    setTalukaOffice('Haveli Sub-Registry Office 04');
    setLanguagePreference('English (EN)');
    setTwoFactor(true);
    setAutoLogout('30 minutes');
    setDarkMode(false);
  };

  const filteredData = MUTATION_DATA.filter((item) => {
    if (activeFilter === 'All') return true;
    return item.anchal.toLowerCase().includes(activeFilter.toLowerCase());
  });

  return (
    <div className={`bihar-dashboard-wrapper ${darkMode ? 'theme-dark' : ''}`}>
      <style>{`
        .bihar-dashboard-wrapper {
          display: flex;
          min-height: 100vh;
          width: 100vw;
          margin-left: calc(-50vw + 50%);
          background-color: #f6f8fb;
          color: #1e293b;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          box-sizing: border-box;
        }

        .bihar-sidebar {
          width: 250px;
          min-width: 250px;
          background: #ffffff;
          border-right: 1px solid #e2e8f0;
          display: flex;
          flex-direction: column;
          padding: 1.5rem 1rem 1.5rem 1.25rem;
          position: sticky;
          top: 0;
          height: 100vh;
          box-sizing: border-box;
        }

        .bihar-brand {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding-bottom: 1.5rem;
        }

        .bihar-brand-emblem {
          width: 38px;
          height: 38px;
          border-radius: 50%;
          border: 2px solid #006747;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #006747;
          font-size: 1.15rem;
          background: #f0fdf4;
          flex-shrink: 0;
        }

        .bihar-brand-title {
          font-size: 1.02rem;
          font-weight: 700;
          color: #004d34;
          line-height: 1.2;
        }

        .bihar-brand-sub {
          font-size: 0.64rem;
          color: #64748b;
          line-height: 1.25;
          margin-top: 2px;
        }

        .bihar-brand-gov {
          font-size: 0.62rem;
          font-weight: 700;
          color: #006747;
          letter-spacing: 0.05em;
          margin-top: 2px;
        }

        .sidebar-section-title {
          font-size: 0.68rem;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #94a3b8;
          margin-bottom: 0.6rem;
          padding-left: 0.5rem;
        }

        .sidebar-nav {
          display: flex;
          flex-direction: column;
          gap: 0.28rem;
          flex: 1;
        }

        .sidebar-nav-item {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.62rem 0.85rem;
          border-radius: 8px;
          font-size: 0.86rem;
          font-weight: 500;
          color: #475569;
          background: transparent;
          border: none;
          cursor: pointer;
          text-align: left;
          width: 100%;
          transition: all 0.15s ease;
        }

        .sidebar-nav-item:hover {
          background: #f1f5f9;
          color: #0f172a;
        }

        .sidebar-nav-item.active {
          background: #006747;
          color: #ffffff;
          font-weight: 600;
        }

        .sidebar-nav-item svg {
          width: 17px;
          height: 17px;
          flex-shrink: 0;
        }

        .sidebar-bottom-actions {
          margin-top: auto;
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
          padding-top: 1rem;
          border-top: 1px solid #f1f5f9;
        }

        .sidebar-profile-link {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          padding: 0.6rem 0.85rem;
          background: none;
          border: none;
          color: #475569;
          font-size: 0.86rem;
          font-weight: 500;
          cursor: pointer;
          border-radius: 8px;
          text-align: left;
          width: 100%;
          transition: background 0.15s;
        }

        .sidebar-profile-link:hover,
        .sidebar-profile-link.active {
          background: #f1f5f9;
          color: #0f172a;
        }

        .sidebar-signout {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          padding: 0.6rem 0.85rem;
          background: none;
          border: none;
          color: #dc2626;
          font-size: 0.86rem;
          font-weight: 600;
          cursor: pointer;
          border-radius: 8px;
          text-align: left;
          width: 100%;
          transition: background 0.15s;
        }

        .sidebar-signout:hover {
          background: #fef2f2;
        }

        .bihar-main {
          flex: 1;
          display: flex;
          flex-direction: column;
          padding: 1.5rem 2.2rem 2.5rem 2.2rem;
          overflow-y: auto;
          box-sizing: border-box;
        }

        .bihar-topbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.2rem;
        }

        .bihar-breadcrumbs {
          font-size: 0.75rem;
          font-weight: 600;
          color: #94a3b8;
          letter-spacing: 0.03em;
          display: flex;
          align-items: center;
          gap: 0.45rem;
        }

        .bihar-breadcrumbs span.active-crumb {
          color: #006747;
          font-weight: 700;
        }

        .bihar-header {
          margin-bottom: 1.4rem;
        }

        .bihar-header h1 {
          font-size: 1.65rem;
          font-weight: 800;
          color: #0f172a;
          margin-bottom: 0.25rem;
          letter-spacing: -0.02em;
        }

        .bihar-header p {
          font-size: 0.88rem;
          color: #64748b;
        }

        /* =============================================
           SEARCH LAND & CADASTRAL RECORDS STYLES
        ============================================= */
        .search-box-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 1.4rem 1.5rem 1.2rem 1.5rem;
          box-shadow: 0 1px 3px rgba(0,0,0,0.02);
          margin-bottom: 1.75rem;
        }

        .search-tab-row {
          display: flex;
          gap: 0.5rem;
          margin-bottom: 1.35rem;
          overflow-x: auto;
          padding-bottom: 0.2rem;
        }

        .search-tab-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.5rem 0.95rem;
          border-radius: 8px;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
          border: 1px solid #e2e8f0;
          background: #f8fafc;
          color: #64748b;
          white-space: nowrap;
        }

        .search-tab-btn:hover {
          color: #0f172a;
          background: #f1f5f9;
        }

        .search-tab-btn.active {
          background: #ffffff;
          color: #006747;
          border-color: #006747;
          box-shadow: 0 1px 2px rgba(0, 103, 71, 0.08);
        }

        .search-form-row {
          display: grid;
          grid-template-columns: 1fr 1fr 1fr 1.2fr;
          gap: 1rem;
          margin-bottom: 1.25rem;
        }

        .search-input-group {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }

        .search-input-label {
          font-size: 0.68rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #64748b;
        }

        .search-control {
          width: 100%;
          padding: 0.6rem 0.85rem;
          background: #ffffff;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 0.82rem;
          color: #1e293b;
          font-weight: 500;
          outline: none;
          transition: border-color 0.15s;
          box-sizing: border-box;
        }

        .search-control:focus {
          border-color: #006747;
          box-shadow: 0 0 0 2px rgba(0, 103, 71, 0.1);
        }

        select.search-control {
          appearance: none;
          background-image: url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%2394a3b8%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095.1c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.9z%22%2F%3E%3C%2F%3E");
          background-repeat: no-repeat;
          background-position: right 0.75rem center;
          background-size: 0.65rem auto;
          padding-right: 2rem;
          cursor: pointer;
        }

        .search-actions-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding-top: 1rem;
          border-top: 1px solid #f1f5f9;
        }

        .search-sync-note {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          font-size: 0.75rem;
          color: #059669;
          font-weight: 500;
        }

        .search-buttons-group {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .btn-clear-filters {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.52rem 1rem;
          background: #ffffff;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 0.8rem;
          font-weight: 600;
          color: #374151;
          cursor: pointer;
          transition: all 0.15s;
        }

        .btn-clear-filters:hover {
          background: #f9fafb;
        }

        .btn-search-submit {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.52rem 1.35rem;
          background: #006747;
          border: none;
          border-radius: 6px;
          font-size: 0.82rem;
          font-weight: 600;
          color: #ffffff;
          cursor: pointer;
          transition: background 0.15s;
          box-shadow: 0 1px 2px rgba(0,0,0,0.05);
        }

        .btn-search-submit:hover {
          background: #005238;
        }

        /* Results Header */
        .results-section-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.25rem;
        }

        .results-count-title {
          font-size: 0.98rem;
          font-weight: 700;
          color: #0f172a;
          display: flex;
          align-items: center;
          gap: 0.65rem;
        }

        .badge-matched-count {
          background: #ecfdf5;
          color: #059669;
          border: 1px solid #a7f3d0;
          font-size: 0.72rem;
          font-weight: 700;
          padding: 0.18rem 0.55rem;
          border-radius: 9999px;
        }

        .export-buttons-group {
          display: flex;
          gap: 0.5rem;
        }

        .btn-export {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.42rem 0.75rem;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          font-size: 0.74rem;
          font-weight: 600;
          color: #475569;
          cursor: pointer;
          transition: all 0.15s;
        }

        .btn-export:hover {
          background: #f8fafc;
          border-color: #cbd5e1;
        }

        /* Results 2 Cards Grid */
        .results-cards-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.25rem;
        }

        .parcel-result-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 1.35rem 1.45rem;
          box-shadow: 0 1px 3px rgba(0,0,0,0.02);
          display: flex;
          flex-direction: column;
        }

        .parcel-card-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 1.25rem;
          padding-bottom: 1.1rem;
          border-bottom: 1px solid #f1f5f9;
        }

        .parcel-title {
          font-size: 1.05rem;
          font-weight: 700;
          color: #0f172a;
          line-height: 1.2;
          margin-bottom: 0.2rem;
        }

        .parcel-sub {
          font-size: 0.76rem;
          color: #64748b;
        }

        .badge-jamabandi-active {
          background: #ecfdf5;
          color: #059669;
          border: 1px solid #a7f3d0;
          border-radius: 9999px;
          padding: 0.25rem 0.65rem;
          font-size: 0.72rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          white-space: nowrap;
        }

        .parcel-grid-details {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.9rem;
          margin-bottom: 1.15rem;
        }

        .parcel-detail-item {
          display: flex;
          flex-direction: column;
        }

        .parcel-label {
          font-size: 0.67rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #94a3b8;
          margin-bottom: 0.2rem;
        }

        .parcel-val {
          font-size: 0.84rem;
          font-weight: 700;
          color: #0f172a;
          line-height: 1.3;
        }

        .parcel-val.mono {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          color: #006747;
        }

        .parcel-val-sub {
          font-size: 0.72rem;
          color: #64748b;
          font-weight: 400;
          margin-top: 1px;
        }

        .parcel-status-banner {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          border-radius: 6px;
          padding: 0.55rem 0.85rem;
          font-size: 0.75rem;
          color: #15803d;
          font-weight: 600;
          margin-bottom: 1.15rem;
          display: flex;
          align-items: center;
          gap: 0.4rem;
        }

        .parcel-verified-banner {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          padding: 0.55rem 0.85rem;
          font-size: 0.74rem;
          color: #475569;
          font-weight: 500;
          margin-bottom: 1.15rem;
          display: flex;
          align-items: center;
          gap: 0.4rem;
        }

        .parcel-actions-stack {
          display: flex;
          flex-direction: column;
          gap: 0.6rem;
          margin-top: auto;
        }

        .btn-full-details {
          width: 100%;
          padding: 0.5rem;
          background: #ffffff;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 0.78rem;
          font-weight: 600;
          color: #374151;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.4rem;
          transition: all 0.15s;
        }

        .btn-full-details:hover {
          background: #f9fafb;
          border-color: #9ca3af;
        }

        .parcel-actions-row {
          display: flex;
          gap: 0.6rem;
        }

        .btn-card-action {
          flex: 1;
          padding: 0.5rem;
          background: #ffffff;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 0.76rem;
          font-weight: 600;
          color: #374151;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.35rem;
          transition: all 0.15s;
          white-space: nowrap;
        }

        .btn-card-action:hover {
          background: #f9fafb;
        }

        .btn-card-action.green-btn {
          color: #006747;
          border-color: #a7f3d0;
          background: #f0fdf4;
        }

        .btn-card-action.green-btn:hover {
          background: #dcfce7;
        }

        /* =============================================
           OWNERSHIP HISTORY STYLES
        ============================================= */
        .ownership-property-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 1.35rem 1.5rem;
          box-shadow: 0 1px 3px rgba(0,0,0,0.02);
          margin-bottom: 1.75rem;
        }

        .ownership-card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding-bottom: 1.25rem;
          border-bottom: 1px solid #f1f5f9;
          margin-bottom: 1.25rem;
        }

        .ownership-verified-icon {
          width: 34px;
          height: 34px;
          border-radius: 50%;
          background: #f0fdf4;
          color: #16a34a;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 1px solid #bbf7d0;
          flex-shrink: 0;
        }

        .ownership-prop-title {
          font-size: 1.05rem;
          font-weight: 700;
          color: #0f172a;
          line-height: 1.2;
          margin-bottom: 0.25rem;
        }

        .ownership-prop-sub {
          font-size: 0.77rem;
          color: #64748b;
        }

        .badge-verified-jamabandi {
          background: #f0fdf4;
          color: #16a34a;
          border: 1px solid #bbf7d0;
          border-radius: 9999px;
          padding: 0.25rem 0.75rem;
          font-size: 0.74rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }

        .ownership-meta-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1.5rem;
        }

        .ownership-meta-col {
          display: flex;
          flex-direction: column;
        }

        .ownership-meta-label {
          font-size: 0.68rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #94a3b8;
          margin-bottom: 0.35rem;
        }

        .ownership-meta-val {
          font-size: 1.05rem;
          font-weight: 800;
          color: #0f172a;
          margin-bottom: 0.2rem;
        }

        .ownership-meta-val.green-mono {
          color: #006747;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        }

        .ownership-meta-val.green-text {
          color: #16a34a;
        }

        .ownership-meta-sub {
          font-size: 0.73rem;
          color: #64748b;
        }

        .timeline-section-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.25rem;
        }

        .timeline-title {
          font-size: 1rem;
          font-weight: 700;
          color: #0f172a;
          margin-bottom: 0.15rem;
        }

        .timeline-sub {
          font-size: 0.78rem;
          color: #64748b;
        }

        .timeline-badge-count {
          font-size: 0.75rem;
          color: #64748b;
          font-weight: 600;
        }

        .vertical-timeline-container {
          display: flex;
          flex-direction: column;
          position: relative;
        }

        .timeline-entry {
          display: flex;
          gap: 1.25rem;
          position: relative;
        }

        .timeline-track {
          display: flex;
          flex-direction: column;
          align-items: center;
          width: 32px;
          flex-shrink: 0;
        }

        .timeline-circle {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 2;
          flex-shrink: 0;
        }

        .timeline-circle.active-green {
          background: #006747;
          color: #ffffff;
          box-shadow: 0 0 0 4px #ecfdf5;
        }

        .timeline-circle.grey-circle {
          background: #f1f5f9;
          color: #64748b;
          border: 1px solid #cbd5e1;
        }

        .timeline-line {
          width: 2px;
          flex: 1;
          background: #e2e8f0;
          margin: 6px 0;
        }

        .timeline-card {
          flex: 1;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 1.25rem 1.4rem;
          box-shadow: 0 1px 3px rgba(0,0,0,0.02);
          margin-bottom: 1.5rem;
        }

        .timeline-card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.6rem;
        }

        .badge-active-title {
          background: #dcfce7;
          color: #15803d;
          font-size: 0.68rem;
          font-weight: 700;
          padding: 0.2rem 0.55rem;
          border-radius: 4px;
          letter-spacing: 0.04em;
        }

        .badge-historical {
          background: #f1f5f9;
          color: #475569;
          font-size: 0.68rem;
          font-weight: 700;
          padding: 0.2rem 0.55rem;
          border-radius: 4px;
          letter-spacing: 0.04em;
        }

        .badge-reg-no {
          background: #f8fafc;
          color: #64748b;
          border: 1px solid #e2e8f0;
          font-size: 0.68rem;
          font-weight: 600;
          padding: 0.2rem 0.55rem;
          border-radius: 4px;
        }

        .timeline-date {
          font-size: 0.76rem;
          color: #64748b;
          font-weight: 500;
        }

        .timeline-deed-title {
          font-size: 1.05rem;
          font-weight: 700;
          color: #0f172a;
          margin-bottom: 0.25rem;
        }

        .timeline-deed-sub {
          font-size: 0.78rem;
          color: #64748b;
          margin-bottom: 1rem;
        }

        .timeline-details-table {
          display: flex;
          flex-direction: column;
          gap: 0.45rem;
          background: #f8fafc;
          border: 1px solid #f1f5f9;
          border-radius: 6px;
          padding: 0.75rem 1rem;
          margin-bottom: 1rem;
        }

        .timeline-detail-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 0.78rem;
        }

        .timeline-row-label {
          color: #64748b;
          font-weight: 500;
        }

        .timeline-row-val {
          color: #0f172a;
          font-weight: 600;
          text-align: right;
        }

        .timeline-row-val.green-bold {
          color: #006747;
          font-weight: 700;
        }

        .timeline-row-val.green-text {
          color: #16a34a;
          font-weight: 600;
        }

        .timeline-actions {
          display: flex;
          gap: 0.75rem;
        }

        .btn-deed-action {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.45rem 0.85rem;
          background: #ffffff;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 0.76rem;
          font-weight: 600;
          color: #374151;
          cursor: pointer;
          transition: all 0.15s;
        }

        .btn-deed-action:hover {
          background: #f9fafb;
          border-color: #9ca3af;
        }

        /* =============================================
           DASHBOARD & SETTINGS SHARED STYLES
        ============================================= */
        .bihar-status-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.3rem 0.85rem;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 9999px;
          font-size: 0.75rem;
          font-weight: 600;
          color: #334155;
          box-shadow: 0 1px 2px rgba(0,0,0,0.03);
        }

        .bihar-status-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #10b981;
        }

        .bihar-stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 1.2rem;
          margin-bottom: 1.5rem;
        }

        .bihar-stat-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 1.15rem 1.25rem;
          display: flex;
          flex-direction: column;
          box-shadow: 0 1px 3px rgba(0,0,0,0.02);
        }

        .stat-card-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 0.6rem;
        }

        .stat-card-title {
          font-size: 0.68rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: #64748b;
          line-height: 1.3;
          max-width: 80%;
        }

        .stat-icon {
          width: 22px;
          height: 22px;
          color: #006747;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .stat-card-value {
          font-size: 1.6rem;
          font-weight: 800;
          color: #0f172a;
          letter-spacing: -0.02em;
          line-height: 1.1;
          margin-bottom: 0.45rem;
        }

        .stat-card-footer {
          font-size: 0.72rem;
          display: flex;
          align-items: center;
          gap: 0.3rem;
          font-weight: 500;
        }

        .trend-green {
          color: #10b981;
        }

        .trend-orange {
          color: #d97706;
        }

        .trend-muted {
          color: #64748b;
        }

        .bihar-content-layout {
          display: grid;
          grid-template-columns: 2.1fr 1fr;
          gap: 1.25rem;
          align-items: start;
        }

        .bihar-panel {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          box-shadow: 0 1px 3px rgba(0,0,0,0.02);
          overflow: hidden;
        }

        .panel-header-row {
          padding: 1.2rem 1.25rem;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          border-bottom: 1px solid #f1f5f9;
        }

        .panel-title {
          font-size: 0.98rem;
          font-weight: 700;
          color: #0f172a;
          margin-bottom: 0.2rem;
        }

        .panel-subtitle {
          font-size: 0.77rem;
          color: #64748b;
        }

        .table-filter-pills {
          display: flex;
          gap: 0.35rem;
          background: #f8fafc;
          padding: 3px;
          border-radius: 6px;
          border: 1px solid #e2e8f0;
        }

        .filter-pill {
          background: transparent;
          border: none;
          padding: 0.3rem 0.65rem;
          font-size: 0.72rem;
          font-weight: 600;
          color: #64748b;
          border-radius: 5px;
          cursor: pointer;
          transition: all 0.15s;
        }

        .filter-pill.active {
          background: #ffffff;
          color: #0f172a;
          box-shadow: 0 1px 2px rgba(0,0,0,0.06);
        }

        .bihar-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.8rem;
          text-align: left;
        }

        .bihar-table th {
          background: #f8fafc;
          color: #64748b;
          font-weight: 600;
          font-size: 0.68rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          padding: 0.75rem 1.2rem;
          border-bottom: 1px solid #e2e8f0;
        }

        .bihar-table td {
          padding: 0.9rem 1.2rem;
          border-bottom: 1px solid #f1f5f9;
          vertical-align: middle;
        }

        .bihar-table tr:last-child td {
          border-bottom: none;
        }

        .case-cell {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          color: #006747;
          font-weight: 600;
          font-size: 0.78rem;
        }

        .raiyat-cell-name {
          font-weight: 600;
          color: #0f172a;
          font-size: 0.82rem;
          margin-bottom: 2px;
        }

        .raiyat-cell-sub {
          font-size: 0.72rem;
          color: #64748b;
        }

        .anchal-cell {
          color: #334155;
          font-size: 0.8rem;
        }

        .date-cell {
          color: #64748b;
          font-size: 0.78rem;
        }

        .badge-status {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.2rem 0.55rem;
          border-radius: 4px;
          font-size: 0.72rem;
          font-weight: 600;
        }

        .badge-approved {
          background: #f0fdf4;
          color: #15803d;
          border: 1px solid #bbf7d0;
        }

        .badge-review {
          background: #fefce8;
          color: #a16207;
          border: 1px solid #fef08a;
        }

        .badge-disposed {
          background: #f1f5f9;
          color: #475569;
          border: 1px solid #cbd5e1;
        }

        .action-link {
          color: #006747;
          font-weight: 600;
          font-size: 0.78rem;
          text-decoration: none;
          cursor: pointer;
        }

        .action-link:hover {
          text-decoration: underline;
        }

        .panel-footer-row {
          padding: 0.85rem 1.25rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: #f8fafc;
          border-top: 1px solid #e2e8f0;
          font-size: 0.75rem;
          color: #64748b;
        }

        .view-all-link {
          color: #006747;
          font-weight: 600;
          cursor: pointer;
        }

        .right-column {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }

        .updates-list {
          padding: 1rem 1.25rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .update-item {
          display: flex;
          gap: 0.65rem;
          font-size: 0.78rem;
          line-height: 1.4;
        }

        .update-dot {
          width: 5px;
          height: 5px;
          border-radius: 50%;
          background: #006747;
          margin-top: 6px;
          flex-shrink: 0;
        }

        .update-text {
          color: #334155;
          font-weight: 500;
        }

        .update-meta {
          font-size: 0.7rem;
          color: #94a3b8;
          margin-top: 2px;
        }

        .support-panel {
          padding: 1.25rem;
        }

        .support-header {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.95rem;
          font-weight: 700;
          color: #0f172a;
          margin-bottom: 0.4rem;
        }

        .support-desc {
          font-size: 0.76rem;
          color: #64748b;
          line-height: 1.4;
          margin-bottom: 1rem;
        }

        .support-details-box {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          padding: 0.75rem 0.9rem;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          margin-bottom: 1rem;
          font-size: 0.75rem;
        }

        .support-detail-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .support-label {
          color: #64748b;
          font-weight: 600;
          font-size: 0.68rem;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .support-val {
          color: #0f172a;
          font-weight: 600;
        }

        .btn-support-ticket {
          width: 100%;
          padding: 0.65rem;
          background: #ffffff;
          border: 1px solid #006747;
          color: #006747;
          border-radius: 6px;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          transition: all 0.15s;
        }

        .btn-support-ticket:hover {
          background: #f0fdf4;
        }

        /* Settings CSS */
        .settings-notice-bar {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 0.9rem 1.25rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.5rem;
          box-shadow: 0 1px 2px rgba(0,0,0,0.02);
          gap: 1rem;
        }

        .settings-notice-content {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          font-size: 0.8rem;
          color: #475569;
        }

        .settings-notice-icon {
          color: #006747;
          display: flex;
          align-items: center;
          flex-shrink: 0;
        }

        .settings-actions {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          flex-shrink: 0;
        }

        .btn-settings-cancel {
          padding: 0.5rem 1.1rem;
          background: #ffffff;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 0.82rem;
          font-weight: 600;
          color: #374151;
          cursor: pointer;
          transition: all 0.15s;
        }

        .btn-settings-cancel:hover {
          background: #f9fafb;
        }

        .btn-settings-save {
          padding: 0.5rem 1.25rem;
          background: #006747;
          border: none;
          border-radius: 6px;
          font-size: 0.82rem;
          font-weight: 600;
          color: #ffffff;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          box-shadow: 0 1px 2px rgba(0,0,0,0.05);
          transition: background 0.15s;
        }

        .btn-settings-save:hover {
          background: #005238;
        }

        .settings-grid-layout {
          display: grid;
          grid-template-columns: 1.7fr 1.1fr;
          gap: 1.35rem;
          align-items: start;
        }

        .settings-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 1.4rem;
          box-shadow: 0 1px 3px rgba(0,0,0,0.02);
        }

        .settings-card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1.25rem;
        }

        .settings-card-title-group {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .settings-card-title {
          font-size: 0.98rem;
          font-weight: 700;
          color: #0f172a;
        }

        .badge-verified-uidai {
          background: #f1f5f9;
          color: #475569;
          border: 1px solid #e2e8f0;
          border-radius: 9999px;
          padding: 0.2rem 0.65rem;
          font-size: 0.7rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
        }

        .profile-user-banner {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 1rem 1.15rem;
          display: flex;
          align-items: center;
          gap: 1.1rem;
          margin-bottom: 1.35rem;
        }

        .profile-avatar-wrap {
          position: relative;
          width: 58px;
          height: 58px;
          flex-shrink: 0;
        }

        .profile-avatar-img {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          object-fit: cover;
          border: 2px solid #ffffff;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }

        .avatar-cam-badge {
          position: absolute;
          bottom: -2px;
          right: -2px;
          width: 20px;
          height: 20px;
          background: #006747;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #ffffff;
          border: 2px solid #ffffff;
          font-size: 0.65rem;
        }

        .profile-info-name {
          font-size: 1.05rem;
          font-weight: 700;
          color: #0f172a;
          line-height: 1.2;
          margin-bottom: 0.2rem;
        }

        .profile-info-role {
          font-size: 0.77rem;
          color: #64748b;
          margin-bottom: 0.35rem;
        }

        .profile-photo-btn {
          background: none;
          border: none;
          color: #006747;
          font-size: 0.76rem;
          font-weight: 600;
          padding: 0;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }

        .profile-photo-btn:hover {
          text-decoration: underline;
        }

        .settings-form-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
        }

        .form-full-width {
          grid-column: span 2;
        }

        .form-field-group {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }

        .field-label {
          font-size: 0.68rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #64748b;
        }

        .field-input-box {
          position: relative;
          display: flex;
          align-items: center;
        }

        .field-input {
          width: 100%;
          padding: 0.6rem 0.85rem;
          background: #ffffff;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 0.82rem;
          color: #1e293b;
          font-weight: 500;
          outline: none;
          transition: border-color 0.15s;
          box-sizing: border-box;
        }

        .field-input:focus {
          border-color: #006747;
          box-shadow: 0 0 0 2px rgba(0, 103, 71, 0.1);
        }

        .field-input-addon-right {
          position: absolute;
          right: 0.75rem;
          color: #94a3b8;
          display: flex;
          align-items: center;
          pointer-events: none;
        }

        .badge-locked {
          background: #f1f5f9;
          color: #64748b;
          font-size: 0.68rem;
          font-weight: 600;
          padding: 0.15rem 0.5rem;
          border-radius: 4px;
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          border: 1px solid #e2e8f0;
        }

        .badge-verified-green {
          background: #f0fdf4;
          color: #15803d;
          font-size: 0.68rem;
          font-weight: 600;
          padding: 0.15rem 0.5rem;
          border-radius: 4px;
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          border: 1px solid #bbf7d0;
        }

        select.field-input {
          appearance: none;
          background-image: url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%2394a3b8%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095.1c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.9z%22%2F%3E%3C%2F%3E");
          background-repeat: no-repeat;
          background-position: right 0.75rem center;
          background-size: 0.65rem auto;
          padding-right: 2rem;
          cursor: pointer;
        }

        .security-list {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }

        .security-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding-bottom: 1.1rem;
          border-bottom: 1px solid #f1f5f9;
        }

        .security-row:last-child {
          border-bottom: none;
          padding-bottom: 0;
        }

        .security-item-left {
          display: flex;
          align-items: flex-start;
          gap: 0.75rem;
        }

        .security-item-icon {
          color: #475569;
          margin-top: 2px;
          flex-shrink: 0;
        }

        .security-item-title {
          font-size: 0.83rem;
          font-weight: 600;
          color: #0f172a;
          display: flex;
          align-items: center;
          gap: 0.45rem;
        }

        .badge-mandatory {
          background: #ecfdf5;
          color: #059669;
          font-size: 0.65rem;
          font-weight: 600;
          padding: 0.1rem 0.45rem;
          border-radius: 4px;
          border: 1px solid #a7f3d0;
        }

        .security-item-desc {
          font-size: 0.74rem;
          color: #64748b;
          margin-top: 2px;
        }

        .toggle-switch {
          position: relative;
          width: 44px;
          height: 24px;
          background: #e2e8f0;
          border-radius: 9999px;
          cursor: pointer;
          transition: background 0.2s;
          border: none;
          padding: 0;
          outline: none;
          flex-shrink: 0;
        }

        .toggle-switch.is-active {
          background: #006747;
        }

        .toggle-knob {
          position: absolute;
          top: 3px;
          left: 3px;
          width: 18px;
          height: 18px;
          background: #ffffff;
          border-radius: 50%;
          box-shadow: 0 1px 2px rgba(0,0,0,0.2);
          transition: transform 0.2s;
        }

        .toggle-switch.is-active .toggle-knob {
          transform: translateX(20px);
        }

        .auto-logout-select {
          padding: 0.4rem 1.6rem 0.4rem 0.75rem;
          border: 1px solid #d1d5db;
          border-radius: 6px;
          font-size: 0.78rem;
          font-weight: 600;
          color: #334155;
          background: #ffffff;
          cursor: pointer;
          outline: none;
          appearance: none;
          background-image: url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%2394a3b8%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095.1c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.9z%22%2F%3E%3C%2F%3E");
          background-repeat: no-repeat;
          background-position: right 0.5rem center;
          background-size: 0.6rem auto;
        }

        @media (max-width: 1100px) {
          .bihar-stats-grid,
          .ownership-meta-grid,
          .results-cards-grid,
          .search-form-row {
            grid-template-columns: repeat(2, 1fr);
          }
          .bihar-content-layout,
          .settings-grid-layout {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Left Sidebar Navigator */}
      <aside className="bihar-sidebar">
        <div className="bihar-brand">
          <div className="bihar-brand-emblem">
            <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none">
              <path d="M12 2L3 7v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V7l-9-5z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>
          <div>
            <div className="bihar-brand-title">eLand Registration</div>
            <div className="bihar-brand-sub">Dept. of Land Resources &amp; Registration</div>
            <div className="bihar-brand-gov">GOVT OF INDIA</div>
          </div>
          <button className="btn btn-secondary" onClick={handleLogout} id="dashboard-logout">
            Sign Out
                    </button>
                  </div>
                </div>

      {/* Quick Actions */}
                      <div>
        <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Quick Actions
        </h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1rem',
          }}
        >
          {roleConfig.actions.map((action, i) => (
                    <button
              key={i}
              className="card"
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                border: '1px solid var(--border-subtle)',
                transition: 'all 0.2s ease',
                background: 'rgba(30, 41, 59, 0.5)',
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = 'var(--primary)';
                (e.currentTarget as HTMLElement).style.background = 'rgba(37, 99, 235, 0.07)';
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.borderColor = 'var(--border-subtle)';
                (e.currentTarget as HTMLElement).style.background = 'rgba(30, 41, 59, 0.5)';
              }}
            >
              <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>
                {['📋', '🔄', '📊', '📄'][i]}
              </div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.25rem' }}>
                {action}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Coming in next phase →
              </div>
                      </button>
                    ))}
                  </div>
                </div>

      {/* Platform Status */}
      <div className="card">
        <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '1rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Platform Status
        </h2>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          {[
            { label: 'REST API', status: 'ok', icon: '🔌' },
            { label: 'PostgreSQL DB', status: 'ok', icon: '🗄️' },
            { label: 'Blockchain (HLF)', status: 'warning', icon: '⛓️' },
            { label: 'IPFS Storage', status: 'warning', icon: '📦' },
          ].map(({ label, status, icon }) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>{icon}</span>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{label}</span>
              <span className={`status-badge ${status}`} style={{ fontSize: '0.72rem' }}>
                {status === 'ok' ? '● Online' : '● Pending'}
                      </span>
                    </div>
          ))}
            </div>
          </div>
    </div>
  );
};
