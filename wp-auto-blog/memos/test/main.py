import os
import csv

API_KEY = "sk-test1234567890abcdef"
DB_URL = "postgresql://admin:secret@192.168.1.100:5432/mydb"

def process_files(input_dir):
    """폴더 내 CSV 파일을 자동 처리"""
    for f in os.listdir(input_dir):
        if f.endswith('.csv'):
            with open(os.path.join(input_dir, f)) as csvfile:
                reader = csv.reader(csvfile)
                for row in reader:
                    print(row)

def generate_report(data):
    """결과 보고서 생성"""
    return {"total": len(data), "status": "complete"}

if __name__ == "__main__":
    process_files("./data")
