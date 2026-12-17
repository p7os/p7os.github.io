import React from 'react';
import { exportChanges, exportFullBackup, importAndMergeChanges, importFullBackup, validateSyncData } from '../services/db.ts';
import { DownloadIcon, UploadCloudIcon } from './icons.tsx';
import { useToast } from './Toast.tsx';
import { Modal } from './Modal.tsx';
import { Notebook, Note, CalendarEvent } from '../types.ts';

interface ParsedSyncPayload {
    notebooks: Notebook[];
    notes: Note[];
    events: CalendarEvent[];
}

const LAST_EXPORT_KEY = 'lastExportTimestamp';
const LAST_FULL_BACKUP_KEY = 'lastFullBackupTimestamp';

const readTimestamp = (key: string): number => {
    const storedDate = localStorage.getItem(key);
    if (!storedDate) return 0;
    const parsed = parseInt(storedDate, 10);
    return Number.isNaN(parsed) ? 0 : parsed;
};

const formatEnglishDateTime = (timestamp: number): string =>
    new Date(timestamp).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });

const triggerJsonDownload = (dataStr: string, filename: string) => {
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
};

export const DataSyncView: React.FC = () => {
    const { addToast } = useToast();
    const [lastSyncDate, setLastSyncDate] = React.useState<number>(() => readTimestamp(LAST_EXPORT_KEY));
    const [lastBackupDate, setLastBackupDate] = React.useState<number>(() => readTimestamp(LAST_FULL_BACKUP_KEY));
    const [pendingImportData, setPendingImportData] = React.useState<ParsedSyncPayload | null>(null);
    const [pendingRestoreData, setPendingRestoreData] = React.useState<ParsedSyncPayload | null>(null);
    
    const getLastExportDate = (): number => lastSyncDate;

    const setLastExportDate = () => {
        const now = Date.now();
        localStorage.setItem(LAST_EXPORT_KEY, now.toString());
        setLastSyncDate(now);
    };

    const setLastFullBackupDate = () => {
        const now = Date.now();
        localStorage.setItem(LAST_FULL_BACKUP_KEY, now.toString());
        setLastBackupDate(now);
    };

    const parseSyncFile = (file: File, onParsed: (data: ParsedSyncPayload) => void, label: string) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const text = e.target?.result;
                if (typeof text !== 'string') throw new Error("Invalid file content");
                const raw = JSON.parse(text);
                const validated = validateSyncData(raw);
                onParsed(validated);
            } catch (error: any) {
                console.error(`${label} read failed:`, error);
                addToast(`${label} failed: ${error.message}`, 'error');
            }
        };
        reader.onerror = () => {
            addToast(`${label} failed: Could not read the selected file`, 'error');
        };
        reader.readAsText(file);
    };

    const handleExport = async () => {
        try {
            const lastExport = getLastExportDate();
            const dataStr = await exportChanges(lastExport);
            
            const changes = JSON.parse(dataStr);
            if(changes.notebooks.length === 0 && changes.notes.length === 0 && changes.events.length === 0) {
                 addToast('No new changes to export since last sync', 'info');
                 return;
            }

            triggerJsonDownload(dataStr, `p7os_changes_${new Date().toISOString().split('T')[0]}.json`);
            
            setLastExportDate();
            addToast(
                lastExport ? `Changes since ${formatEnglishDateTime(lastExport)} exported` : 'Changes exported',
                'success'
            );

        } catch (error) {
            console.error('Export failed:', error);
            addToast('Failed to export changes', 'error');
        }
    };

    const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        parseSyncFile(file, (data) => setPendingImportData(data), 'Import');
        event.target.value = '';
    };

    const confirmImport = async () => {
        if (!pendingImportData) return;
        try {
            await importAndMergeChanges(pendingImportData);
            setPendingImportData(null);
            addToast('Changes imported. The app will now reload', 'success');
            setTimeout(() => window.location.reload(), 1500);
        } catch (error: any) {
            console.error('Import failed:', error);
            addToast(`Import failed: ${error.message}`, 'error');
            setPendingImportData(null);
        }
    };
    
    const handleFullBackup = async () => {
        try {
            const dataStr = await exportFullBackup();
            triggerJsonDownload(dataStr, `p7os_full_backup_${new Date().toISOString().split('T')[0]}.json`);
            setLastFullBackupDate();
            addToast('Full backup created successfully', 'success');
        } catch (error) {
            console.error('Backup failed:', error);
            addToast('Failed to create backup', 'error');
        }
    };

    const handleRestore = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        parseSyncFile(file, (data) => setPendingRestoreData(data), 'Restore');
        event.target.value = '';
    };

    const confirmRestore = async () => {
        if (!pendingRestoreData) return;
        try {
            await importFullBackup(pendingRestoreData);
            setPendingRestoreData(null);
            addToast('Data restored successfully. The app will now reload', 'success');
            setTimeout(() => window.location.reload(), 1500);
        } catch (error: any) {
            console.error('Restore failed:', error);
            addToast(`Restore failed: ${error.message}`, 'error');
            setPendingRestoreData(null);
        }
    };

    return (
        <div className="space-y-10 animate-fade-in text-[var(--text-color)]">
            <div>
                <h2 className="text-2xl font-bold text-[var(--header-text-color)] mb-3">Delta Sync (for frequent updates)</h2>
                <p className="text-[var(--text-color)]">
                    Use this tool to quickly sync only the items that have changed since your last sync between devices.
                </p>
                <p className="text-sm text-[var(--text-color-light)] mt-2">
                    Use AirDrop (Apple), Quick Share (Android), or direct file transfer on desktop/laptop to move the exported file between devices.
                </p>
                 <p className="text-[var(--text-color)] my-4">
                    Last sync was on: <strong>{lastSyncDate ? formatEnglishDateTime(lastSyncDate) : 'Never'}</strong>
                </p>
                <div className="flex flex-col sm:flex-row gap-4">
                    <input type="file" id="import-file" className="hidden" accept=".json,application/json" onChange={handleImport} />
                    <button onClick={handleExport} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[var(--button-bg)] text-[var(--button-text)] font-bold py-3 px-6 rounded-lg hover:bg-[var(--button-hover-bg)] transition-colors duration-200">
                        <DownloadIcon /> Export Changes
                    </button>
                    <label htmlFor="import-file" className="w-full sm:w-auto cursor-pointer flex items-center justify-center gap-2 bg-brand-blue text-white font-bold py-3 px-6 rounded-lg hover:bg-brand-blue/80 transition-colors duration-200">
                        <UploadCloudIcon /> Import & Merge Changes
                    </label>
                </div>
            </div>
            
            <hr className="border-[var(--border-color)]" />
      
            <div>
                <h2 className="text-2xl font-bold text-[var(--header-text-color)] mb-3">Full Backup & Restore</h2>
                <p className="text-[var(--text-color)]">
                   Create a complete backup of all your data for safekeeping, or restore your planner from a backup file.
                   <strong className="text-red-500"> Warning: Restoring will overwrite all current data.</strong>
                </p>
                <p className="text-[var(--text-color)] my-4">
                    Last backup was on: <strong>{lastBackupDate ? formatEnglishDateTime(lastBackupDate) : 'Never'}</strong>
                </p>
                <div className="flex flex-col sm:flex-row gap-4 mt-4">
                    <input type="file" id="restore-file" className="hidden" accept=".json,application/json" onChange={handleRestore} />
                     <button onClick={handleFullBackup} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[var(--button-bg)] text-[var(--button-text)] font-bold py-3 px-6 rounded-lg hover:bg-[var(--button-hover-bg)] transition-colors duration-200">
                        <DownloadIcon /> Create Full Backup
                    </button>
                    <label htmlFor="restore-file" className="w-full sm:w-auto cursor-pointer flex items-center justify-center gap-2 bg-red-600 text-white font-bold py-3 px-6 rounded-lg hover:bg-red-700 transition-colors duration-200">
                        <UploadCloudIcon /> Restore from Backup
                    </label>
                </div>
            </div>

            <Modal isOpen={!!pendingImportData} onClose={() => setPendingImportData(null)} title="Import & Merge Changes?" size="sm">
                <div className="space-y-4">
                    <p className="text-[var(--text-color)]">
                        Are you sure you want to import and merge these changes? Newer content from the file will update your local data.
                    </p>
                    <div className="flex justify-end gap-2 pt-4 border-t border-[var(--border-color)]">
                        <button onClick={() => setPendingImportData(null)} className="bg-[var(--button-secondary-bg)] hover:bg-[var(--button-secondary-hover-bg)] text-[var(--button-secondary-text)] font-bold py-2 px-4 rounded-lg">
                            Cancel
                        </button>
                        <button onClick={confirmImport} className="bg-brand-blue hover:bg-brand-blue/80 text-white font-bold py-2 px-4 rounded-lg">
                            Import & Merge
                        </button>
                    </div>
                </div>
            </Modal>

            <Modal isOpen={!!pendingRestoreData} onClose={() => setPendingRestoreData(null)} title="Restore Full Backup?" size="sm">
                <div className="space-y-4">
                    <p className="text-[var(--text-color)]">
                        <strong className="text-red-500">Warning:</strong> Restoring from a backup will completely erase all current data and replace it with the backup file. This cannot be undone.
                    </p>
                    <div className="flex justify-end gap-2 pt-4 border-t border-[var(--border-color)]">
                        <button onClick={() => setPendingRestoreData(null)} className="bg-[var(--button-secondary-bg)] hover:bg-[var(--button-secondary-hover-bg)] text-[var(--button-secondary-text)] font-bold py-2 px-4 rounded-lg">
                            Cancel
                        </button>
                        <button onClick={confirmRestore} className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg">
                            Restore Data
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};