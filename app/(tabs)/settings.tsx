import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { useTracks, BuoyColor } from '../../context/TrackContext';

export default function SettingsScreen() {
  const { tracks, activeTrackId, setActiveTrackId, addTrack, deleteTrack, addBuoyToTrack, deleteBuoyFromTrack } = useTracks();
  
  const [newTrackName, setNewTrackName] = useState('');
  const [inputLat, setInputLat] = useState('');
  const [inputLon, setInputLon] = useState('');
  const [selectedColor, setSelectedColor] = useState<BuoyColor>('blue');

  const activeTrack = tracks.find((t: any) => t.id === activeTrackId);

  const handleAddTrack = () => {
    if (newTrackName.trim() !== '') {
      addTrack(newTrackName);
      setNewTrackName('');
    }
  };

  const handleAddBuoy = () => {
    if (activeTrackId && inputLat && inputLon) {
      const lat = parseFloat(inputLat.replace(',', '.'));
      const lon = parseFloat(inputLon.replace(',', '.'));
      // ÚJ: Nem adjuk át a placed értéket
      addBuoyToTrack(activeTrackId, lat, lon, selectedColor);
      setInputLat('');
      setInputLon('');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.settingsBox}>
        {/* VISSZA GOMB ELTÁVOLÍTVA */}

        <Text style={styles.title}>1. PÁLYÁK (TRACKS)</Text>
        <View style={styles.trackInputRow}>
          <TextInput style={[styles.input, {flex: 1, marginBottom: 0}]} placeholder="Új pálya neve..." value={newTrackName} onChangeText={setNewTrackName} />
          <TouchableOpacity style={styles.smallBtn} onPress={handleAddTrack}><Text style={styles.smallBtnText}>HOZZÁAD</Text></TouchableOpacity>
        </View>

        {tracks.length > 0 && (
          <ScrollView horizontal style={styles.trackSelector} showsHorizontalScrollIndicator={false}>
            {tracks.map((t: any) => (
              <View key={t.id} style={[styles.trackCard, activeTrackId === t.id && styles.activeTrackCard]}>
                <TouchableOpacity style={{flex: 1}} onPress={() => setActiveTrackId(t.id)}>
                  <Text style={[styles.trackName, activeTrackId === t.id && {color: '#fff'}]}>{t.name} ({t.buoys.length})</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => deleteTrack(t.id)}><Text style={styles.deleteTrackBtn}>X</Text></TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        )}

        {activeTrack ? (
          <View style={{marginTop: 30}}>
            <Text style={styles.title}>2. BÓJÁK ({activeTrack.name})</Text>
            
            <View style={styles.row}>
              <TextInput style={[styles.input, {flex: 1, marginRight: 10}]} placeholder="Lat" keyboardType="numeric" value={inputLat} onChangeText={setInputLat} />
              <TextInput style={[styles.input, {flex: 1}]} placeholder="Lon" keyboardType="numeric" value={inputLon} onChangeText={setInputLon} />
            </View>

            <View style={styles.row}>
              <Text style={styles.label}>Szín:</Text>
              {(['blue', 'yellow', 'orange'] as BuoyColor[]).map(color => (
                <TouchableOpacity 
                  key={color} 
                  style={[styles.colorCircle, { backgroundColor: color, borderWidth: selectedColor === color ? 3 : 0 }]} 
                  onPress={() => setSelectedColor(color)} 
                />
              ))}
            </View>
            {/* LERAKVA KAPCSOLÓ ELTÁVOLÍTVA */}

            <TouchableOpacity style={styles.button} onPress={handleAddBuoy}><Text style={styles.buttonText}>BÓJA LERAKÁSA</Text></TouchableOpacity>

            <View style={styles.tableContainer}>
              {activeTrack.buoys.map((buoy: any, index: number) => (
                <View key={buoy.id} style={styles.tableRow}>
                  {/* Szín és Placed státusz vizuális jelzése a listában is */}
                  <View style={[styles.tinyColorDot, {backgroundColor: buoy.placed ? 'black' : buoy.color}]} />
                  <View style={{flex: 1}}>
                    <Text style={styles.tableCell}>#{index + 1}: {buoy.lat.toFixed(4)}, {buoy.lon.toFixed(4)}</Text>
                    {/* ÚJ: Kiírjuk a placed értékét */}
                    <Text style={[styles.tableCell, {color: buoy.placed ? 'green' : '#888', fontWeight: 'bold', fontSize: 10}]}>
                      {buoy.placed ? '✓ LERAKVA' : '✗ NINCS LERAKVA'}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => deleteBuoyFromTrack(activeTrack.id, buoy.id)}><Text style={styles.deleteBtn}>X</Text></TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <Text style={styles.infoText}>Hozz létre és válassz ki egy pályát a bóják felviteléhez!</Text>
        )}
      </ScrollView>
    </View>
  );
}

// ... styles marad (A tinyColorDot-ot és a szövegeket picit igazítottam a flexbox miatt, a korábbi styles tökéletes hozzá)
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  settingsBox: { padding: 30, paddingTop: 60, paddingBottom: 60 },
  title: { fontSize: 16, fontWeight: 'bold', marginBottom: 15, marginTop: 10, color: '#333' },
  input: { borderBottomWidth: 1, borderColor: '#ccc', marginBottom: 15, fontSize: 16, fontFamily: 'monospace', paddingVertical: 5 },
  trackInputRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  smallBtn: { backgroundColor: '#000', padding: 10, marginLeft: 10, borderRadius: 5 },
  smallBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  trackSelector: { flexDirection: 'row', marginBottom: 10, paddingVertical: 5 },
  trackCard: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: '#f0f0f0', marginRight: 10, borderRadius: 8, minWidth: 100 },
  activeTrackCard: { backgroundColor: '#000' },
  trackName: { fontWeight: 'bold', marginRight: 10 },
  deleteTrackBtn: { color: 'red', fontWeight: 'bold' },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  label: { fontSize: 14, fontWeight: 'bold', marginRight: 15 },
  colorCircle: { width: 30, height: 30, borderRadius: 15, marginRight: 10, borderColor: '#000' },
  button: { backgroundColor: '#000', padding: 12, alignItems: 'center', marginBottom: 20, borderRadius: 5 },
  buttonText: { color: '#fff', fontWeight: 'bold' },
  tableContainer: { marginTop: 10 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderColor: '#eee' },
  tinyColorDot: { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  tableCell: { fontSize: 12, fontFamily: 'monospace' },
  deleteBtn: { color: 'red', fontWeight: 'bold', paddingHorizontal: 10 },
  infoText: { marginTop: 40, textAlign: 'center', color: '#888', fontStyle: 'italic' }
});