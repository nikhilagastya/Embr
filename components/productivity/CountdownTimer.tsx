import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Modal,
  TextInput,
  Alert,
  Vibration,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { CountdownTimer as Timer } from '../../types/productivity';
import AsyncStorage from '@react-native-async-storage/async-storage';

const TIMERS_STORAGE_KEY = '@productivity_timers';

export function CountdownTimer() {
  const { colors } = useTheme();
  const [timers, setTimers] = useState<Timer[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadTimers();
    startTimerInterval();
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  const startTimerInterval = () => {
    intervalRef.current = setInterval(() => {
      setTimers(prevTimers => {
        const updatedTimers = prevTimers.map(timer => {
          if (timer.isActive && !timer.isPaused && timer.remainingTime > 0) {
            const newRemainingTime = Math.max(0, timer.remainingTime - 1);
            if (newRemainingTime === 0) {
              // Timer finished
              Vibration.vibrate([0, 500, 200, 500]);
              Alert.alert(
                'Timer Finished!',
                `${timer.name} has completed.`,
                [{ text: 'OK' }]
              );
              return { ...timer, isActive: false, isPaused: false };
            }
            return { ...timer, remainingTime: newRemainingTime };
          }
          return timer;
        });
        saveTimersToStorage(updatedTimers);
        return updatedTimers;
      });
    }, 1000);
  };

  const loadTimers = async () => {
    try {
      const stored = await AsyncStorage.getItem(TIMERS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        const timersWithDates = parsed.map((timer: any) => ({
          ...timer,
          createdAt: new Date(timer.createdAt),
          startedAt: timer.startedAt ? new Date(timer.startedAt) : undefined,
        }));
        setTimers(timersWithDates);
      }
    } catch (error) {
      console.error('Error loading timers:', error);
    }
  };

  const saveTimersToStorage = async (newTimers: Timer[]) => {
    try {
      await AsyncStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(newTimers));
    } catch (error) {
      console.error('Error saving timers:', error);
    }
  };

  const saveTimers = (newTimers: Timer[]) => {
    setTimers(newTimers);
    saveTimersToStorage(newTimers);
  };

  const addTimer = (name: string, duration: number) => {
    const newTimer: Timer = {
      id: Date.now().toString(),
      name,
      duration,
      remainingTime: duration,
      isActive: false,
      isPaused: false,
      createdAt: new Date(),
    };
    saveTimers([...timers, newTimer]);
  };

  const startTimer = (id: string) => {
    const updatedTimers = timers.map(timer =>
      timer.id === id
        ? { ...timer, isActive: true, isPaused: false, startedAt: new Date() }
        : timer
    );
    saveTimers(updatedTimers);
  };

  const pauseTimer = (id: string) => {
    const updatedTimers = timers.map(timer =>
      timer.id === id ? { ...timer, isPaused: !timer.isPaused } : timer
    );
    saveTimers(updatedTimers);
  };

  const stopTimer = (id: string) => {
    const updatedTimers = timers.map(timer =>
      timer.id === id
        ? {
            ...timer,
            isActive: false,
            isPaused: false,
            remainingTime: timer.duration,
            startedAt: undefined,
          }
        : timer
    );
    saveTimers(updatedTimers);
  };

  const deleteTimer = (id: string) => {
    Alert.alert(
      'Delete Timer',
      'Are you sure you want to delete this timer?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            const updatedTimers = timers.filter(timer => timer.id !== id);
            saveTimers(updatedTimers);
          },
        },
      ]
    );
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes
        .toString()
        .padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`;
  };

  const getProgress = (timer: Timer) => {
    return ((timer.duration - timer.remainingTime) / timer.duration) * 100;
  };

  const renderTimerItem = ({ item }: { item: Timer }) => (
    <View style={[styles.timerItem, { backgroundColor: colors.surface }]}>
      <View style={styles.timerHeader}>
        <Text style={[styles.timerName, { color: colors.text }]}>{item.name}</Text>
        <TouchableOpacity onPress={() => deleteTimer(item.id)}>
          <MaterialIcons name="delete" size={20} color={colors.error} />
        </TouchableOpacity>
      </View>

      <View style={styles.timerDisplay}>
        <Text style={[styles.timerTime, { color: colors.text }]}>
          {formatTime(item.remainingTime)}
        </Text>
        <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.progressFill,
              {
                backgroundColor: colors.primary,
                width: `${getProgress(item)}%`,
              },
            ]}
          />
        </View>
      </View>

      <View style={styles.timerControls}>
        {!item.isActive ? (
          <TouchableOpacity
            style={[styles.controlButton, { backgroundColor: colors.primary }]}
            onPress={() => startTimer(item.id)}
            disabled={item.remainingTime === 0}
          >
            <MaterialIcons name="play-arrow" size={24} color="white" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[
              styles.controlButton,
              { backgroundColor: item.isPaused ? colors.primary : colors.warning },
            ]}
            onPress={() => pauseTimer(item.id)}
          >
            <MaterialIcons
              name={item.isPaused ? 'play-arrow' : 'pause'}
              size={24}
              color="white"
            />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.controlButton, { backgroundColor: colors.error }]}
          onPress={() => stopTimer(item.id)}
        >
          <MaterialIcons name="stop" size={24} color="white" />
        </TouchableOpacity>
      </View>

      {item.isActive && (
        <View style={styles.timerStatus}>
          <Text style={[styles.statusText, { color: colors.textSecondary }]}>
            {item.isPaused ? 'Paused' : 'Running...'}
          </Text>
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Timers</Text>
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: colors.primary }]}
          onPress={() => setShowAddModal(true)}
        >
          <MaterialIcons name="add" size={24} color="white" />
        </TouchableOpacity>
      </View>

      {timers.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialIcons name="timer-off" size={64} color={colors.textSecondary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            No timers created
          </Text>
          <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
            Tap the + button to create your first timer
          </Text>
        </View>
      ) : (
        <FlatList
          data={timers}
          renderItem={renderTimerItem}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
        />
      )}

      <TimerModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSave={addTimer}
      />
    </View>
  );
}

interface TimerModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (name: string, duration: number) => void;
}

function TimerModal({ visible, onClose, onSave }: TimerModalProps) {
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [hours, setHours] = useState('0');
  const [minutes, setMinutes] = useState('25');
  const [seconds, setSeconds] = useState('0');

  useEffect(() => {
    if (visible) {
      setName('');
      setHours('0');
      setMinutes('25');
      setSeconds('0');
    }
  }, [visible]);

  const handleSave = () => {
    const totalSeconds =
      parseInt(hours) * 3600 + parseInt(minutes) * 60 + parseInt(seconds);

    if (!name.trim()) {
      Alert.alert('Error', 'Please enter a name for the timer');
      return;
    }

    if (totalSeconds <= 0) {
      Alert.alert('Error', 'Please enter a valid duration');
      return;
    }

    onSave(name.trim(), totalSeconds);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
        <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose}>
            <Text style={[styles.modalButton, { color: colors.textSecondary }]}>
              Cancel
            </Text>
          </TouchableOpacity>
          <Text style={[styles.modalTitle, { color: colors.text }]}>New Timer</Text>
          <TouchableOpacity onPress={handleSave}>
            <Text style={[styles.modalButton, { color: colors.primary }]}>Save</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.modalContent}>
          <View style={styles.inputSection}>
            <Text style={[styles.label, { color: colors.text }]}>Timer Name</Text>
            <TextInput
              style={[
                styles.textInput,
                {
                  backgroundColor: colors.surface,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              value={name}
              onChangeText={setName}
              placeholder="Enter timer name"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          <View style={styles.inputSection}>
            <Text style={[styles.label, { color: colors.text }]}>Duration</Text>
            <View style={styles.timeInputContainer}>
              <View style={styles.timeInput}>
                <TextInput
                  style={[
                    styles.timeField,
                    {
                      backgroundColor: colors.surface,
                      color: colors.text,
                      borderColor: colors.border,
                    },
                  ]}
                  value={hours}
                  onChangeText={setHours}
                  keyboardType="numeric"
                  maxLength={2}
                />
                <Text style={[styles.timeLabel, { color: colors.textSecondary }]}>
                  hours
                </Text>
              </View>
              <View style={styles.timeInput}>
                <TextInput
                  style={[
                    styles.timeField,
                    {
                      backgroundColor: colors.surface,
                      color: colors.text,
                      borderColor: colors.border,
                    },
                  ]}
                  value={minutes}
                  onChangeText={setMinutes}
                  keyboardType="numeric"
                  maxLength={2}
                />
                <Text style={[styles.timeLabel, { color: colors.textSecondary }]}>
                  mins
                </Text>
              </View>
              <View style={styles.timeInput}>
                <TextInput
                  style={[
                    styles.timeField,
                    {
                      backgroundColor: colors.surface,
                      color: colors.text,
                      borderColor: colors.border,
                    },
                  ]}
                  value={seconds}
                  onChangeText={setSeconds}
                  keyboardType="numeric"
                  maxLength={2}
                />
                <Text style={[styles.timeLabel, { color: colors.textSecondary }]}>
                  secs
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  list: {
    paddingBottom: 20,
  },
  timerItem: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  timerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  timerName: {
    fontSize: 18,
    fontWeight: '600',
  },
  timerDisplay: {
    alignItems: 'center',
    marginBottom: 16,
  },
  timerTime: {
    fontSize: 32,
    fontWeight: '700',
    marginBottom: 8,
  },
  progressBar: {
    width: '100%',
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  timerControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
  },
  controlButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerStatus: {
    alignItems: 'center',
    marginTop: 8,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  modalButton: {
    fontSize: 16,
    fontWeight: '600',
  },
  modalContent: {
    padding: 20,
  },
  inputSection: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  timeInputContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  timeInput: {
    flex: 1,
    alignItems: 'center',
  },
  timeField: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 18,
    textAlign: 'center',
    width: '100%',
  },
  timeLabel: {
    marginTop: 4,
    fontSize: 12,
  },
});