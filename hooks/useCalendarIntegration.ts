import { useState, useEffect, useCallback } from 'react';
import { CalendarIntegrationService } from '../services/calendarIntegration';
import { Account } from '../components/AccountChips';
import { EventDetails } from '../components/EventCard';

interface UseCalendarIntegrationReturn {
  // Data
  accounts: Account[];
  recentEvents: any[];
  recentEmails: any[];
  driveFiles: any[];

  // Loading states
  loading: boolean;
  loadingAccounts: boolean;
  loadingEvents: boolean;
  loadingEmails: boolean;
  loadingDrive: boolean;

  // Error states
  error: string | null;
  accountsError: string | null;

  // Actions
  refreshAccounts: () => Promise<void>;
  refreshEvents: () => Promise<void>;
  refreshEmails: () => Promise<void>;
  refreshDriveFiles: () => Promise<void>;
  refreshAll: () => Promise<void>;
  createEvent: (event: EventDetails, selectedAccount: string) => Promise<{ success: boolean; eventId?: string; calendarLink?: string }>;
  searchEmails: (query: string, maxResults?: number) => Promise<any[]>;
  searchDriveFiles: (query: string, maxFiles?: number) => Promise<any[]>;

  // Utilities
  getAccountByEmail: (email: string) => Account | undefined;
  isAccountActive: (email: string) => boolean;
}

export const useCalendarIntegration = (): UseCalendarIntegrationReturn => {
  // Data state
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [recentEvents, setRecentEvents] = useState<any[]>([]);
  const [recentEmails, setRecentEmails] = useState<any[]>([]);
  const [driveFiles, setDriveFiles] = useState<any[]>([]);

  // Loading states
  const [loading, setLoading] = useState(true);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [loadingEmails, setLoadingEmails] = useState(false);
  const [loadingDrive, setLoadingDrive] = useState(false);

  // Error states
  const [error, setError] = useState<string | null>(null);
  const [accountsError, setAccountsError] = useState<string | null>(null);

  // Refresh accounts
  const refreshAccounts = useCallback(async () => {
    try {
      setLoadingAccounts(true);
      setAccountsError(null);

      const userAccounts = await CalendarIntegrationService.getUserAccounts();
      setAccounts(userAccounts);

      console.log(`🔗 Refreshed ${userAccounts.length} user accounts`);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load accounts';
      setAccountsError(errorMessage);
      console.error('Failed to refresh accounts:', err);
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  // Refresh events
  const refreshEvents = useCallback(async () => {
    try {
      setLoadingEvents(true);
      const events = await CalendarIntegrationService.getTodaysEvents();
      setRecentEvents(events);

      console.log(`📅 Refreshed ${events.length} calendar events`);
    } catch (err) {
      console.error('Failed to refresh events:', err);
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  // Refresh emails
  const refreshEmails = useCallback(async () => {
    try {
      setLoadingEmails(true);
      const emails = await CalendarIntegrationService.getRecentEmails(20);
      setRecentEmails(emails);

      console.log(`📧 Refreshed ${emails.length} recent emails`);
    } catch (err) {
      console.error('Failed to refresh emails:', err);
    } finally {
      setLoadingEmails(false);
    }
  }, []);

  // Refresh drive files
  const refreshDriveFiles = useCallback(async () => {
    try {
      setLoadingDrive(true);
      const files = await CalendarIntegrationService.searchDriveFiles('', 20);
      setDriveFiles(files);

      console.log(`📁 Refreshed ${files.length} Drive files`);
    } catch (err) {
      console.error('Failed to refresh drive files:', err);
    } finally {
      setLoadingDrive(false);
    }
  }, []);

  // Refresh all data
  const refreshAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      await Promise.all([
        refreshAccounts(),
        refreshEvents(),
        refreshEmails(),
        refreshDriveFiles(),
      ]);

      console.log('🔄 All data refreshed successfully');
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to refresh data';
      setError(errorMessage);
      console.error('Failed to refresh all data:', err);
    } finally {
      setLoading(false);
    }
  }, [refreshAccounts, refreshEvents, refreshEmails, refreshDriveFiles]);

  // Create event with proper confirmation
  const createEvent = useCallback(async (
    event: EventDetails,
    selectedAccount: string
  ): Promise<{ success: boolean; eventId?: string; calendarLink?: string }> => {
    try {
      const result = await CalendarIntegrationService.createEventWithConfirmation(
        event,
        selectedAccount
      );

      // Refresh events after creation
      if (result.success) {
        setTimeout(() => refreshEvents(), 1000); // Small delay to ensure event is indexed
      }

      return result;
    } catch (err) {
      console.error('Failed to create event:', err);
      throw err;
    }
  }, [refreshEvents]);

  // Search emails
  const searchEmails = useCallback(async (
    query: string,
    maxResults: number = 20
  ): Promise<any[]> => {
    try {
      const response = await CalendarIntegrationService.getAllGoogleData({
        maxEmails: maxResults,
        emailQuery: query,
        includeCalendar: false,
        includeDrive: false,
      });

      return response?.aggregated?.emails || [];
    } catch (err) {
      console.error('Failed to search emails:', err);
      return [];
    }
  }, []);

  // Search drive files
  const searchDriveFiles = useCallback(async (
    query: string,
    maxFiles: number = 20
  ): Promise<any[]> => {
    try {
      const files = await CalendarIntegrationService.searchDriveFiles(query, maxFiles);
      return files;
    } catch (err) {
      console.error('Failed to search drive files:', err);
      return [];
    }
  }, []);

  // Utility functions
  const getAccountByEmail = useCallback((email: string): Account | undefined => {
    return accounts.find(account => account.email === email);
  }, [accounts]);

  const isAccountActive = useCallback((email: string): boolean => {
    const account = getAccountByEmail(email);
    return account?.isActive !== false;
  }, [getAccountByEmail]);

  // Initial data load
  useEffect(() => {
    refreshAll();
  }, []);

  return {
    // Data
    accounts,
    recentEvents,
    recentEmails,
    driveFiles,

    // Loading states
    loading,
    loadingAccounts,
    loadingEvents,
    loadingEmails,
    loadingDrive,

    // Error states
    error,
    accountsError,

    // Actions
    refreshAccounts,
    refreshEvents,
    refreshEmails,
    refreshDriveFiles,
    refreshAll,
    createEvent,
    searchEmails,
    searchDriveFiles,

    // Utilities
    getAccountByEmail,
    isAccountActive,
  };
};