import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { router } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Location from 'expo-location'; // Szükség lesz a jelenlegi helyzetre az X/Y importnál
import { useTracks, BuoyColor, Buoy } from '../../context/TrackContext';

export default function SettingsScreen() {
  const { tracks, activeTrackId, setActiveTrackId, addTrack, deleteTrack, addBuoyToTrack, deleteBuoyFromTrack, importTrack } = useTracks();
  
  const [newTrackName, setNewTrackName] = useState('');
  const [inputLat, setInputLat] = useState('');
  const [inputLon, setInputLon] = useState('');
  const [selectedColor, setSelectedColor] = useState<BuoyColor>('blue');

  const activeTrack = tracks.find((t: any) => t.id === activeTrackId);

  // --- ÚJ: CSV IMPORTÁLÓ LOGIKA ---
  const handleImportCSV = async () => {
    try {
      // 1. Fájl kiválasztása
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', '*/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const fileUri = result.assets[0].uri;
      const fileName = result.assets[0].name.replace(/\.[^/.]+$/, ""); // Kiterjesztés eltávolítása a névhez
      
      // 2. Fájl tartalmának beolvasása és megtisztítása az Exceles "szeméttől"
      const fileContent = await FileSystem.readAsStringAsync(fileUri);
      
      // Eltüntetjük a láthatatlan BOM karaktert és a Windows-os (\r) sortöréseket!
      const cleanContent = fileContent.replace(/^\uFEFF/, '').replace(/\r/g, '');
      const lines = cleanContent.split('\n').map(l => l.trim()).filter(l => l.length > 0);

      if (lines.length < 2) {
        Alert.alert('Hiba', 'A CSV fájl üres, vagy nincs benne adat.');
        return;
      }

      // 3. Fejléc elemzése (Automatikusan eldönti a típust)
      const headerRow = lines[0].toLowerCase();
      // Eltávolítjuk az esetlegesen a sor legvégén lévő üres pontosvesszőket
      const cleanHeaderRow = headerRow.replace(/[;,]+$/, '');
      const headers = cleanHeaderRow.split(';').length > 1 ? cleanHeaderRow.split(';') : cleanHeaderRow.split(','); // Támogatja a pontosvesszős és vesszős CSV-t is
      
      const isXY = headers.includes('x') && headers.includes('y');
      
      // Oszlopok indexének megkeresése
      const idIdx = headers.indexOf('id');
      const colorIdx = headers.indexOf('color');
      const latIdx = headers.indexOf('lat');
      const lonIdx = headers.indexOf('lon');
      const xIdx = headers.indexOf('x');
      const yIdx = headers.indexOf('y');

      let originLat = 0;
      let originLon = 0;

      // Ha X/Y típusú, lekérjük a JELENLEGI pozíciót a (0,0) origóhoz
      if (isXY) {
        let { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Hiba', 'A helymeghatározás szükséges az X/Y koordináták átszámításához!');
          return;
        }
        const currentLocation = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        originLat = currentLocation.coords.latitude;
        originLon = currentLocation.coords.longitude;
      }

      const importedBuoys: Buoy[] = [];

      // 4. Sorok feldolgozása
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(';').length > 1 ? lines[i].split(';') : lines[i].split(',');
        if (cols.length < 3) continue;

        let finalLat = 0;
        let finalLon = 0;
        
        // Szín validálása (ha rossz a szín a csv-ben, kék lesz)
        const rawColor = colorIdx !== -1 && cols[colorIdx] ? cols[colorIdx].trim().toLowerCase() : 'blue';
        const validColor = ['blue', 'yellow', 'orange'].includes(rawColor) ? rawColor : 'blue';
        const buoyId = idIdx !== -1 && cols[idIdx] ? cols[idIdx].trim() : `${Date.now()}-${i}`;

        if (isXY) {
          // 2. TÍPUS: X/Y-ból Lat/Lon
          const x = parseFloat(cols[xIdx].replace(',', '.')); // X = Kelet-Nyugat (Méter)
          const y = parseFloat(cols[yIdx].replace(',', '.')); // Y = Észak-Dél (Méter)
          
          if (isNaN(x) || isNaN(y)) continue;

          // Visszafelé-trigonometria a radar képletünk alapján:
          // dy = (lat2 - lat1) * 111320  =>  lat2 = lat1 + (dy / 111320)
          // dx = (lon2 - lon1) * (111320 * cos(lat1))  =>  lon2 = lon1 + (dx / (111320 * cos(lat1)))
          finalLat = originLat + (y / 111320);
          finalLon = originLon + (x / (111320 * Math.cos(originLat * Math.PI / 180)));
        } else {
          // 1. TÍPUS: Sima Lat/Lon
          finalLat = parseFloat(cols[latIdx].replace(',', '.'));
          finalLon = parseFloat(cols[lonIdx].replace(',', '.'));
          if (isNaN(finalLat) || isNaN(finalLon)) continue;
        }

        importedBuoys.push({
          id: buoyId,
          lat: finalLat,
          lon: finalLon,
          color: validColor as BuoyColor,
          placed: false // Alapértelmezetten nincs lerakva
        });
      }

      // 5. Pálya létrehozása a fájl nevével és a bójákkal
      importTrack(fileName, importedBuoys);
      Alert.alert('Sikeres Import', `${importedBuoys.length} bója betöltve a(z) "${fileName}" nevű pályára!`);

    } catch (error) {
      console.error(error);
      Alert.alert('Hiba', 'Nem sikerült beolvasni a CSV fájlt.');
    }
  };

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
      addBuoyToTrack(activeTrackId, lat, lon, selectedColor);
      setInputLat('');
      setInputLon('');
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.settingsBox}>

        <Text style={styles.title}>1. PÁLYÁK (TRACKS)</Text>
        
        {/* ÚJ CSV IMPORT GOMB */}
        <TouchableOpacity style={styles.importBtn} onPress={handleImportCSV}>
          <Text style={styles.importBtnText}>📥 CSV IMPORTÁLÁSA</Text>
        </TouchableOpacity>

        <View style={styles.trackInputRow}>
          <TextInput style={[styles.input, {flex: 1, marginBottom: 0}]} placeholder="Vagy új pálya neve..." value={newTrackName} onChangeText={setNewTrackName} />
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

            <TouchableOpacity style={styles.button} onPress={handleAddBuoy}><Text style={styles.buttonText}>BÓJA LERAKÁSA KÉZZEL</Text></TouchableOpacity>

            <View style={styles.tableContainer}>
              {activeTrack.buoys.map((buoy: any, index: number) => (
                <View key={buoy.id} style={styles.tableRow}>
                  <View style={[styles.tinyColorDot, {backgroundColor: buoy.placed ? 'black' : buoy.color}]} />
                  <View style={{flex: 1}}>
                    <Text style={styles.tableCell}>#{index + 1}: {buoy.lat.toFixed(5)}, {buoy.lon.toFixed(5)}</Text>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  settingsBox: { padding: 30, paddingTop: 60, paddingBottom: 60 },
  title: { fontSize: 16, fontWeight: 'bold', marginBottom: 15, marginTop: 10, color: '#333' },
  
  // ÚJ IMPORT GOMB STÍLUS
  importBtn: { backgroundColor: '#4CAF50', padding: 12, borderRadius: 5, alignItems: 'center', marginBottom: 15 },
  importBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 14 },
  
  input: { borderBottomWidth: 1, borderColor: '#ccc', marginBottom: 15, fontSize: 16, fontFamily: 'monospace', paddingVertical: 5 },
  trackInputRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  smallBtn: { backgroundColor: '#000', padding: 10, marginLeft: 10, borderRadius: 5 },
  smallBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 12 },
  trackSelector: { flexDirection: 'row', marginBottom: 10, paddingVertical: 5 },
  trackCard: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: '#f0f0f0', marginRight: 10, borderRadius: 8, minWidth: 100 },
  activeTrackCard: { backgroundColor: '#000' },
  trackName: { fontWeight: 'bold', marginRight: 10 },
  deleteTrackBtn: { color: 'red', fontWeight: 'bold', paddingHorizontal: 5 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  label: { fontSize: 14, fontWeight: 'bold', marginRight: 15 },
  colorCircle: { width: 30, height: 30, borderRadius: 15, marginRight: 10, borderColor: '#000' },
  button: { backgroundColor: '#000', padding: 12, alignItems: 'center', marginBottom: 20, borderRadius: 5 },
  buttonText: { color: '#fff', fontWeight: 'bold' },
  tableContainer: { marginTop: 10 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderColor: '#eee' },
  tinyColorDot: { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
  tableCell: { fontSize: 12, fontFamily: 'monospace' },
  deleteBtn: { color: 'red', fontWeight: 'bold', paddingHorizontal: 15, paddingVertical: 5 },
  infoText: { marginTop: 40, textAlign: 'center', color: '#888', fontStyle: 'italic' }
});