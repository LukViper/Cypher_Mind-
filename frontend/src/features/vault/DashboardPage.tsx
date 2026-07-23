import VaultList from '../../components/vault/VaultList';
import VaultEntryCard from '../../components/vault/VaultEntryCard';
import PasswordGenerator from '../../components/vault/PasswordGenerator';

// Placeholder dashboard page that will host vault operations later.
function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-slate-600">Vault overview placeholder content.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <VaultList />
        <div className="space-y-6">
          <VaultEntryCard />
          <PasswordGenerator />
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
