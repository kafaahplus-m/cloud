
import React, { useState, useEffect, useCallback } from 'react';
import { UserRole, UserProfile, MaintenanceRequest, RequestStatus, PaymentStatus } from './types';
import { cloudDB } from './lib/db';
import Login from './components/Login';
import Onboarding from './components/Onboarding';
import CustomerDashboard from './components/CustomerDashboard';
import TechnicianDashboard from './components/TechnicianDashboard';
import AdminDashboard from './components/AdminDashboard';
import SupervisorDashboard from './components/SupervisorDashboard';

const App: React.FC = () => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [needsOnboarding, setNeedsOnboarding] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // تحميل البيانات من السحابة (Vercel KV Simulation)
  const fetchCloudData = useCallback(async () => {
    setIsSyncing(true);
    const data = await cloudDB.getAllData();
    setRequests(data.requests || []);
    
    const savedUser = localStorage.getItem('kafaa_active_user');
    if (savedUser) setUser(JSON.parse(savedUser));
    
    const savedTheme = localStorage.getItem('kafaa_theme');
    if (savedTheme === 'dark') {
      setDarkMode(true);
      document.documentElement.classList.add('dark');
    }
    setIsSyncing(false);
  }, []);

  useEffect(() => {
    fetchCloudData();

    // الاستماع للتحديثات الفورية من قاعدة البيانات
    const handleCloudUpdate = (e: any) => {
      if (e.detail.key === 'requests') {
        setRequests(e.detail.value);
      }
    };

    window.addEventListener('kafaa-cloud-update', handleCloudUpdate);
    return () => window.removeEventListener('kafaa-cloud-update', handleCloudUpdate);
  }, [fetchCloudData]);

  const toggleDarkMode = () => {
    const newMode = !darkMode;
    setDarkMode(newMode);
    document.documentElement.classList.toggle('dark', newMode);
    localStorage.setItem('kafaa_theme', newMode ? 'dark' : 'light');
  };

  const handleLoginSuccess = async (id: string) => {
    const cleanId = id.trim().toLowerCase();
    const role = cleanId === 'admin1234' ? UserRole.ADMIN : cleanId.startsWith('tec') ? UserRole.TECHNICIAN : UserRole.CUSTOMER;
    
    if (role === UserRole.CUSTOMER) {
      const data = await cloudDB.getAllData();
      const existingCustomer = (data.customers || []).find((c: any) => c.phoneOrCode === id);
      
      if (existingCustomer) {
        setUser(existingCustomer);
        localStorage.setItem('kafaa_active_user', JSON.stringify(existingCustomer));
      } else {
        setNeedsOnboarding(true);
        setUser({ id, role, name: '', phoneOrCode: id });
      }
    } else {
      const u = { id, role, name: role === UserRole.ADMIN ? 'المدير العام' : 'فني كفاءة معتمد', phoneOrCode: id };
      setUser(u);
      localStorage.setItem('kafaa_active_user', JSON.stringify(u));
    }
  };

  const handleOnboardingComplete = async (name: string, location: { lat: number, lng: number, address: string }) => {
    if (!user) return;
    const fullProfile: UserProfile = { ...user, name, location };
    const data = await cloudDB.getAllData();
    const updatedCustomers = [...(data.customers || []), fullProfile];
    
    await cloudDB.sync('customers', updatedCustomers);
    setUser(fullProfile);
    localStorage.setItem('kafaa_active_user', JSON.stringify(fullProfile));
    setNeedsOnboarding(false);
  };

  const updateRequest = async (updatedReq: MaintenanceRequest) => {
    const updated = requests.map(r => r.id === updatedReq.id ? updatedReq : r);
    setRequests(updated);
    await cloudDB.sync('requests', updated);
  };

  const addRequest = async (newReq: MaintenanceRequest) => {
    const updated = [newReq, ...requests];
    setRequests(updated);
    await cloudDB.sync('requests', updated);
  };

  const updatePaymentStatus = async (id: string, paymentStatus: PaymentStatus, method?: string) => {
    const today = new Date();
    today.setMonth(today.getMonth() + 3);
    const warrantyDate = today.toLocaleDateString('ar-SA');

    const updated = requests.map(r => {
      if (r.id === id) {
        return { 
          ...r, 
          paymentStatus, 
          paymentMethod: method || r.paymentMethod || 'CASH',
          status: paymentStatus === PaymentStatus.PAID ? RequestStatus.COMPLETED : r.status,
          warrantyExpiryDate: paymentStatus === PaymentStatus.PAID ? warrantyDate : r.warrantyExpiryDate
        };
      }
      return r;
    });
    setRequests(updated);
    await cloudDB.sync('requests', updated);
  };

  const logout = () => { 
    setUser(null); 
    setNeedsOnboarding(false);
    localStorage.removeItem('kafaa_active_user'); 
  };

  if (!user) return <Login onLogin={handleLoginSuccess} />;
  if (needsOnboarding) return <Onboarding onComplete={handleOnboardingComplete} />;

  return (
    <div className="min-h-screen bg-kafaa-light transition-colors duration-300 dark:bg-slate-950">
      <header className="bg-white/95 dark:bg-slate-900/95 sticky top-0 z-[100] px-6 py-4 flex justify-between items-center border-b border-kafaa-green/10 shadow-sm backdrop-blur-md">
        <div className="flex items-center gap-2">
           <div className="w-10 h-10 kafaa-gradient rounded-xl flex items-center justify-center text-white shadow-lg animate-pulse">⚡</div>
           <div className="flex flex-col">
              <span className="text-lg font-black text-kafaa-dark dark:text-white">كفاءة <span className="text-kafaa-green">بلس</span></span>
              <div className="flex items-center gap-1 -mt-1">
                 <div className={`w-1.5 h-1.5 rounded-full ${isSyncing ? 'bg-amber-400 animate-bounce' : 'bg-kafaa-green'}`}></div>
                 <span className="text-[7px] font-bold text-slate-400 uppercase tracking-widest">Vercel KV Cloud</span>
              </div>
           </div>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={toggleDarkMode} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 text-kafaa-dark dark:text-white transition-all active:scale-90">
            {darkMode ? '☀️' : '🌙'}
          </button>
          <button onClick={logout} className="text-slate-400 font-black text-[10px] hover:text-rose-500 transition-colors bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-lg">خروج</button>
        </div>
      </header>

      <main className={`mx-auto p-4 ${user.role === UserRole.ADMIN ? 'max-w-5xl' : 'max-w-md'}`}>
        {user.role === UserRole.CUSTOMER && (
          <CustomerDashboard 
            requests={requests} 
            onAddRequest={addRequest} 
            onPay={updatePaymentStatus} 
            onUpdateRequest={updateRequest} 
          />
        )}
        {user.role === UserRole.TECHNICIAN && (
          <TechnicianDashboard 
            requests={requests} 
            onUpdateStatus={(id, s) => updateRequest({...requests.find(r=>r.id===id)!, status: s})} 
            onUpdatePayment={updatePaymentStatus} 
            onUpdateRequest={updateRequest}
          />
        )}
        {user.role === UserRole.ADMIN && (
          <AdminDashboard 
            requests={requests} 
            onUpdateRequest={updateRequest} 
            onAddRequest={addRequest} 
          />
        )}
        {user.role === UserRole.SUPERVISOR && (
          <SupervisorDashboard 
            requests={requests} 
            onUpdateStatus={(id, s) => updateRequest({...requests.find(r=>r.id===id)!, status: s})} 
            onUpdateRequest={updateRequest} 
          />
        )}
      </main>

      {/* شريط حالة المزامنة السحابية */}
      <div className="fixed bottom-4 left-4 z-[200]">
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-kafaa-green/20 px-4 py-2 rounded-full flex items-center gap-3 shadow-2xl">
          <div className="relative">
            <div className="w-2 h-2 bg-kafaa-green rounded-full"></div>
            <div className="absolute inset-0 w-2 h-2 bg-kafaa-green rounded-full animate-ping opacity-75"></div>
          </div>
          <span className="text-[9px] font-black text-kafaa-dark dark:text-white uppercase tracking-tighter">Live Sync Active</span>
        </div>
      </div>
    </div>
  );
};

export default App;
