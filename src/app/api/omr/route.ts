import { NextRequest, NextResponse } from 'next/server';
import { writeFile, unlink, readFile } from 'fs/promises';
import { existsSync, mkdirSync } from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export async function POST(request: NextRequest) {
  const tempFiles: string[] = [];
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const settingsStr = formData.get('settings') as string;
    
    if (!file || !settingsStr) {
      return NextResponse.json({ success: false, error: 'Missing file or settings' }, { status: 400 });
    }
    
    const settings = JSON.parse(settingsStr);
    const tempDir = '/tmp/omr_uploads';
    if (!existsSync(tempDir)) mkdirSync(tempDir, { recursive: true });
    
    const ts = Date.now();
    const inputPath = path.join(tempDir, `in_${ts}.jpg`);
    const outputPath = path.join(tempDir, `out_${ts}.jpg`);
    tempFiles.push(inputPath, outputPath);
    
    await writeFile(inputPath, Buffer.from(await file.arrayBuffer()));
    
    const scriptPath = path.join(process.cwd(), 'scripts', 'omr_processor.py');
    const cmd = `python3 "${scriptPath}" "${inputPath}" "${outputPath}" '${settingsStr.replace(/'/g, "'\\''")}'`;
    
    const { stdout, stderr } = await execAsync(cmd, { timeout: 60000, maxBuffer: 1024 * 1024 * 10 });
    
    if (stderr && !stdout) {
      return NextResponse.json({ success: false, error: stderr.substring(0, 500) }, { status: 500 });
    }
    
    let result;
    try {
      result = JSON.parse(stdout);
    } catch {
      return NextResponse.json({ success: false, error: 'Parse error: ' + stdout.substring(0, 300) }, { status: 500 });
    }
    
    if (existsSync(outputPath)) {
      result.annotatedImage = `data:image/jpeg;base64,${(await readFile(outputPath)).toString('base64')}`;
    }
    
    // Cleanup
    for (const f of tempFiles) {
      try { if (existsSync(f)) await unlink(f); } catch {}
    }
    
    return NextResponse.json(result);
  } catch (error) {
    // Cleanup
    for (const f of tempFiles) {
      try { if (existsSync(f)) await unlink(f); } catch {}
    }
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }, { status: 500 });
  }
}
