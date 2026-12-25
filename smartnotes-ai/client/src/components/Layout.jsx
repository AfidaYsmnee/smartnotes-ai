import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Brain } from 'lucide-react';
import Sidebar from './Sidebar';
import UploadModal from './UploadModal';
import { useToast } from './Toast';

export default function Layout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  const handleUploaded = (material) => {
    toast.success(`"${material.file_name}" berhasil diekstrak (${material.slide_count} slide).`);
    navigate(`/materials/${material.id}`);
  };

  return (
    <div className="min-h-screen flex bg-surface-bg text-slate-900">
      <Sidebar
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onOpenUpload={() => setUploadOpen(true)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-white/90 backdrop-blur border-b border-surface-border px-4 flex items-center justify-between">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Buka menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-violet to-brand-blue flex items-center justify-center text-white">
              <Brain className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-sm">SmartNotes AI</span>
          </div>
          <div className="w-8" />
        </header>

        <main className="flex-1 w-full max-w-[1400px] mx-auto p-4 sm:p-6 lg:p-8">
          {typeof children === 'function' ? children({ openUpload: () => setUploadOpen(true) }) : children}
        </main>
      </div>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={handleUploaded}
      />
    </div>
  );
}
