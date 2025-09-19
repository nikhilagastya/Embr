import { useState, useEffect } from 'react';
import { UnifiedGoogleService } from '../services/unifiedGoogleService';

interface UseUnifiedGoogleDataResult {
  emails: any[];
  calendarEvents: any[];
  driveFiles: any[];
  accountSources: {
    mainAccount?: string;
    integratedAccounts: string[];
  };
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

/**
 * Hook to fetch unified Google data from ALL accounts (main + integrated)
 * This can be used by any component that needs Google data
 */
export function useUnifiedGoogleData(userId: string, autoLoad = true): UseUnifiedGoogleDataResult {
  const [emails, setEmails] = useState<any[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [driveFiles, setDriveFiles] = useState<any[]>([]);
  const [accountSources, setAccountSources] = useState<{
    mainAccount?: string;
    integratedAccounts: string[];
  }>({ integratedAccounts: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    if (!userId) return;

    setLoading(true);
    setError(null);

    try {
      console.log('🔄 useUnifiedGoogleData: Fetching all Google data...');
      const result = await UnifiedGoogleService.getAllGoogleData(userId);

      if (result.success) {
        setEmails(result.data.emails || []);
        setCalendarEvents(result.data.calendarEvents || []);
        setDriveFiles(result.data.driveFiles || []);
        setAccountSources(result.accountSources);

        const totalAccounts = (result.accountSources.mainAccount ? 1 : 0) + result.accountSources.integratedAccounts.length;
        console.log('✅ useUnifiedGoogleData: Success', {
          totalAccounts,
          emails: result.data.emails?.length || 0,
          events: result.data.calendarEvents?.length || 0,
          files: result.data.driveFiles?.length || 0
        });
      } else {
        setError(result.error || 'Failed to fetch data');
        console.error('❌ useUnifiedGoogleData: Error', result.error);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      console.error('❌ useUnifiedGoogleData: Exception', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (autoLoad && userId) {
      fetchData();
    }
  }, [userId, autoLoad]);

  return {
    emails,
    calendarEvents,
    driveFiles,
    accountSources,
    loading,
    error,
    refetch: fetchData
  };
}

/**
 * Hook to fetch only emails from ALL accounts
 */
export function useUnifiedEmails(userId: string, options: {
  maxResults?: number;
  query?: string;
} = {}) {
  const [emails, setEmails] = useState<any[]>([]);
  const [accountSources, setAccountSources] = useState<{
    mainAccount?: string;
    integratedAccounts: string[];
  }>({ integratedAccounts: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchEmails = async () => {
    if (!userId) return;

    setLoading(true);
    setError(null);

    try {
      console.log('📧 useUnifiedEmails: Fetching emails from all accounts...');
      const result = await UnifiedGoogleService.getAllEmails(userId, options);

      if (result.success) {
        setEmails(result.data.emails || []);
        setAccountSources(result.accountSources);
        console.log('✅ useUnifiedEmails: Success', result.data.emails?.length || 0, 'emails');
      } else {
        setError(result.error || 'Failed to fetch emails');
        console.error('❌ useUnifiedEmails: Error', result.error);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      console.error('❌ useUnifiedEmails: Exception', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userId) {
      fetchEmails();
    }
  }, [userId, JSON.stringify(options)]);

  return {
    emails,
    accountSources,
    loading,
    error,
    refetch: fetchEmails
  };
}

/**
 * Hook to fetch only calendar events from ALL accounts
 */
export function useUnifiedCalendar(userId: string, options: {
  timeMin?: string;
  timeMax?: string;
  maxResults?: number;
} = {}) {
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [accountSources, setAccountSources] = useState<{
    mainAccount?: string;
    integratedAccounts: string[];
  }>({ integratedAccounts: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCalendar = async () => {
    if (!userId) return;

    setLoading(true);
    setError(null);

    try {
      console.log('📅 useUnifiedCalendar: Fetching events from all accounts...');
      const result = await UnifiedGoogleService.getAllCalendarEvents(userId, options);

      if (result.success) {
        setCalendarEvents(result.data.calendarEvents || []);
        setAccountSources(result.accountSources);
        console.log('✅ useUnifiedCalendar: Success', result.data.calendarEvents?.length || 0, 'events');
      } else {
        setError(result.error || 'Failed to fetch calendar events');
        console.error('❌ useUnifiedCalendar: Error', result.error);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      console.error('❌ useUnifiedCalendar: Exception', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userId) {
      fetchCalendar();
    }
  }, [userId, JSON.stringify(options)]);

  return {
    calendarEvents,
    accountSources,
    loading,
    error,
    refetch: fetchCalendar
  };
}