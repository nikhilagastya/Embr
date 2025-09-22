import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Modal,
  TextInput,
  Switch,
  Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { Alarm, AlarmSound } from '../../types/productivity';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ALARMS_STORAGE_KEY = '@productivity_alarms';

const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function AlarmManager() {
  const { colors } = useTheme();
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingAlarm, setEditingAlarm] = useState<Alarm | null>(null);

  useEffect(() => {
    loadAlarms();
  }, []);

  const loadAlarms = async () => {
    try {
      const stored = await AsyncStorage.getItem(ALARMS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        const alarmsWithDates = parsed.map((alarm: any) => ({
          ...alarm,
          createdAt: new Date(alarm.createdAt),
          updatedAt: new Date(alarm.updatedAt),
        }));
        setAlarms(alarmsWithDates);
      }
    } catch (error) {
      console.error('Error loading alarms:', error);
    }
  };

  const saveAlarms = async (newAlarms: Alarm[]) => {
    try {
      await AsyncStorage.setItem(ALARMS_STORAGE_KEY, JSON.stringify(newAlarms));
      setAlarms(newAlarms);
    } catch (error) {
      console.error('Error saving alarms:', error);
    }
  };

  const addAlarm = (alarmData: Partial<Alarm>) => {
    const newAlarm: Alarm = {
      id: Date.now().toString(),
      name: alarmData.name || 'New Alarm',
      time: alarmData.time || '07:00',
      enabled: true,
      days: alarmData.days || [1, 2, 3, 4, 5], // Monday to Friday by default
      sound: alarmData.sound || 'default',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    saveAlarms([...alarms, newAlarm]);
  };

  const updateAlarm = (id: string, updates: Partial<Alarm>) => {
    const updatedAlarms = alarms.map((alarm) =>
      alarm.id === id
        ? { ...alarm, ...updates, updatedAt: new Date() }
        : alarm
    );
    saveAlarms(updatedAlarms);
  };

  const deleteAlarm = (id: string) => {
    Alert.alert(
      'Delete Alarm',
      'Are you sure you want to delete this alarm?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            const updatedAlarms = alarms.filter((alarm) => alarm.id !== id);
            saveAlarms(updatedAlarms);
          },
        },
      ]
    );
  };

  const toggleAlarm = (id: string) => {
    updateAlarm(id, { enabled: !alarms.find((a) => a.id === id)?.enabled });
  };

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 || 12;
    return `${displayHour}:${minutes} ${ampm}`;
  };

  const formatDays = (days: number[]) => {
    if (days.length === 7) return 'Every day';
    if (days.length === 5 && days.every(d => d >= 1 && d <= 5)) return 'Weekdays';
    if (days.length === 2 && days.includes(0) && days.includes(6)) return 'Weekends';
    return days.map(d => daysOfWeek[d]).join(', ');
  };

  const renderAlarmItem = ({ item }: { item: Alarm }) => (
    <View style={[styles.alarmItem, { backgroundColor: colors.surface }]}>
      <View style={styles.alarmInfo}>
        <Text style={[styles.alarmTime, { color: colors.text }]}>
          {formatTime(item.time)}
        </Text>
        <Text style={[styles.alarmName, { color: colors.text }]}>
          {item.name}
        </Text>
        <Text style={[styles.alarmDays, { color: colors.textSecondary }]}>
          {formatDays(item.days)}
        </Text>
      </View>
      <View style={styles.alarmControls}>
        <Switch
          value={item.enabled}
          onValueChange={() => toggleAlarm(item.id)}
          trackColor={{ false: colors.border, true: colors.primary + '50' }}
          thumbColor={item.enabled ? colors.primary : colors.textSecondary}
        />
        <TouchableOpacity
          style={styles.controlButton}
          onPress={() => {
            setEditingAlarm(item);
            setShowAddModal(true);
          }}
        >
          <MaterialIcons name="edit" size={20} color={colors.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.controlButton}
          onPress={() => deleteAlarm(item.id)}
        >
          <MaterialIcons name="delete" size={20} color={colors.error} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Alarms</Text>
        <TouchableOpacity
          style={[styles.addButton, { backgroundColor: colors.primary }]}
          onPress={() => {
            setEditingAlarm(null);
            setShowAddModal(true);
          }}
        >
          <MaterialIcons name="add" size={24} color="white" />
        </TouchableOpacity>
      </View>

      {alarms.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialIcons name="alarm-off" size={64} color={colors.textSecondary} />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            No alarms set
          </Text>
          <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
            Tap the + button to create your first alarm
          </Text>
        </View>
      ) : (
        <FlatList
          data={alarms}
          renderItem={renderAlarmItem}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
        />
      )}

      <AlarmModal
        visible={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          setEditingAlarm(null);
        }}
        onSave={(alarmData) => {
          if (editingAlarm) {
            updateAlarm(editingAlarm.id, alarmData);
          } else {
            addAlarm(alarmData);
          }
          setShowAddModal(false);
          setEditingAlarm(null);
        }}
        initialData={editingAlarm}
      />
    </View>
  );
}

interface AlarmModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (alarmData: Partial<Alarm>) => void;
  initialData?: Alarm | null;
}

function AlarmModal({ visible, onClose, onSave, initialData }: AlarmModalProps) {
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [time, setTime] = useState('07:00');
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5]);

  useEffect(() => {
    if (initialData) {
      setName(initialData.name);
      setTime(initialData.time);
      setSelectedDays(initialData.days);
    } else {
      setName('');
      setTime('07:00');
      setSelectedDays([1, 2, 3, 4, 5]);
    }
  }, [initialData, visible]);

  const toggleDay = (day: number) => {
    setSelectedDays(prev =>
      prev.includes(day)
        ? prev.filter(d => d !== day)
        : [...prev, day].sort()
    );
  };

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Please enter a name for the alarm');
      return;
    }
    if (selectedDays.length === 0) {
      Alert.alert('Error', 'Please select at least one day');
      return;
    }

    onSave({
      name: name.trim(),
      time,
      days: selectedDays,
    });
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
          <Text style={[styles.modalTitle, { color: colors.text }]}>
            {initialData ? 'Edit Alarm' : 'New Alarm'}
          </Text>
          <TouchableOpacity onPress={handleSave}>
            <Text style={[styles.modalButton, { color: colors.primary }]}>
              Save
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.modalContent}>
          <View style={styles.inputSection}>
            <Text style={[styles.label, { color: colors.text }]}>Alarm Name</Text>
            <TextInput
              style={[
                styles.textInput,
                { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }
              ]}
              value={name}
              onChangeText={setName}
              placeholder="Enter alarm name"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          <View style={styles.inputSection}>
            <Text style={[styles.label, { color: colors.text }]}>Time</Text>
            <TextInput
              style={[
                styles.textInput,
                { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }
              ]}
              value={time}
              onChangeText={setTime}
              placeholder="HH:MM"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          <View style={styles.inputSection}>
            <Text style={[styles.label, { color: colors.text }]}>Repeat</Text>
            <View style={styles.daysContainer}>
              {daysOfWeek.map((day, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.dayButton,
                    { borderColor: colors.border },
                    selectedDays.includes(index) && {
                      backgroundColor: colors.primary,
                      borderColor: colors.primary,
                    },
                  ]}
                  onPress={() => toggleDay(index)}
                >
                  <Text
                    style={[
                      styles.dayText,
                      { color: selectedDays.includes(index) ? 'white' : colors.text },
                    ]}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              ))}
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
  alarmItem: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  alarmInfo: {
    flex: 1,
  },
  alarmTime: {
    fontSize: 24,
    fontWeight: '700',
  },
  alarmName: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 4,
  },
  alarmDays: {
    fontSize: 14,
    marginTop: 2,
  },
  alarmControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  controlButton: {
    padding: 8,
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
  daysContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  dayButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayText: {
    fontSize: 12,
    fontWeight: '600',
  },
});